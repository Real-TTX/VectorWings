import Foundation
import Network

/// A MatGame master inside the test runner, just enough for one pilot: a guest who becomes an account or signs in with another one. The simulator shares
/// the network of the Mac, so the app reaches it at 127.0.0.1 and no real server ever sees a test. The hub of the game answers by long polling.
final class TestMaster {
    static let code = "ABCD-EFGH"
    private typealias Reply = (_ status: String, _ type: String, _ text: String) -> Void
    private struct Request {
        let method: String, path: String, query: String, token: String?, body: Data
        var json: [String: Any] { (try? JSONSerialization.jsonObject(with: body)) as? [String: Any] ?? [:] }
    }

    private let listener: NWListener
    private let queue = DispatchQueue(label: "TestMaster")
    private var accounts: [String: [String: Any]] = [:]
    private var guests = 0
    private var isAway: Bool
    private var isOutgrown = false
    private var isStumbling = false
    private var isSilent = false
    private var delay: TimeInterval = 0
    private var pilot: [String: Any]?
    private var isConfirmed = false
    private var asked = 0
    private var crew = true
    /// What waits for the next poll of a connection to the hub.
    private var mail: [String: [String]] = [:]
    private var opened: Set<String> = []

    /// `away`: it answers like a proxy without its master, until `back()`.
    /// `knowsPilot`: false as for a new guest, who has no pilot file until the app sends one.
    init(away: Bool = false, knowsPilot: Bool = true) throws {
        isAway = away
        pilot = knowsPilot ? ["callsign": "Falke", "avatar": "sola", "ship": 1] : nil
        let parameters = NWParameters.tcp
        parameters.requiredLocalEndpoint = .hostPort(host: "127.0.0.1", port: .any)
        listener = try NWListener(using: parameters)
        let ready = DispatchSemaphore(value: 0)
        listener.stateUpdateHandler = { state in
            if case .ready = state { ready.signal() }
        }
        listener.newConnectionHandler = { [weak self] connection in
            guard let self else { return }
            connection.start(queue: self.queue)
            self.read(connection, Data())
        }
        listener.start(queue: queue)
        guard ready.wait(timeout: .now() + 10) == .success else { throw CocoaError(.fileReadUnknown) }
    }

    var url: String { "http://127.0.0.1:\(listener.port?.rawValue ?? 0)" }
    /// What the pilot does on the page of the master.
    func confirm() { queue.sync { isConfirmed = true } }
    /// How often the app asked whether the pilot confirmed.
    var questions: Int { queue.sync { asked } }
    func leave() { queue.sync { isAway = true } }
    func back() { queue.sync { isAway = false } }
    /// From now on the game on the master wants a newer app.
    func outgrow() { queue.sync { isOutgrown = true } }
    /// Every device is signed out, as after half a year without a start or when the pilot removes it on the page of the master.
    func forget() { queue.sync { accounts = [:] } }
    /// Whether the hub answers every call with an error.
    func stumble(_ on: Bool) { queue.sync { isStumbling = on } }
    /// Whether the hub takes every call and answers none, like a network that has gone quiet.
    func fallSilent(_ on: Bool) { queue.sync { isSilent = on } }
    /// Making an account and signing out take so long, like in a bad network.
    func dawdle(_ seconds: TimeInterval) { queue.sync { delay = seconds } }
    /// The call sign in the pilot file of the master.
    var callsign: String? { queue.sync { pilot?["callsign"] as? String } }
    func stop() { listener.cancel() }

    // MARK: HTTP

    private func read(_ connection: NWConnection, _ received: Data) {
        connection.receive(minimumIncompleteLength: 1, maximumLength: 65536) { [weak self] data, _, isComplete, error in
            guard let self else { return }
            let all = received + (data ?? Data())
            guard let head = all.range(of: Data("\r\n\r\n".utf8)) else {
                if isComplete || error != nil { connection.cancel() } else { self.read(connection, all) }
                return
            }
            let lines = String(decoding: all[..<head.lowerBound], as: UTF8.self).components(separatedBy: "\r\n")
            func header(_ name: String) -> String? {
                lines.first { $0.lowercased().hasPrefix(name + ":") }.map { $0.dropFirst(name.count + 1).trimmingCharacters(in: .whitespaces) }
            }
            let body = all[head.upperBound...]
            if body.count < header("content-length").flatMap({ Int($0) }) ?? 0, !isComplete, error == nil { return self.read(connection, all) }
            let target = lines[0].components(separatedBy: " ")
            let address = (target.count > 1 ? target[1] : "/").components(separatedBy: "?")
            let token = header("authorization").map { $0.replacingOccurrences(of: "Bearer ", with: "") }
            let request = Request(method: target[0], path: address[0], query: address.count > 1 ? address[1] : "", token: token, body: Data(body))
            self.answer(request) { status, type, text in
                let answer = """
                HTTP/1.1 \(status)\r
                Content-Type: \(type); charset=utf-8\r
                Content-Length: \(text.utf8.count)\r
                Connection: close\r
                Access-Control-Allow-Origin: *\r
                Access-Control-Allow-Methods: GET, POST, PUT, DELETE\r
                Access-Control-Allow-Headers: Authorization, Content-Type, X-MatGame-Protocol, X-MatGame-Client, X-Requested-With, X-SignalR-User-Agent\r
                \r
                \(text)
                """
                connection.send(content: Data(answer.utf8), completion: .contentProcessed { _ in connection.cancel() })
            }
        }
    }

    private func answer(_ request: Request, _ reply: @escaping Reply) {
        if request.method == "OPTIONS" { return reply("204 No Content", "text/plain", "") }
        if isAway { return reply("503 Service Unavailable", "text/plain", "") }
        if isOutgrown, request.path.hasPrefix("/vectorwings/") {
            let refusal: [String: Any] = ["error": "Deine App ist zu alt für diesen Server (mindestens 9.0.0).", "update": true]
            return reply("426 Upgrade Required", "application/json", Self.text(refusal))
        }
        if request.path.hasPrefix("/vectorwings/hub") { return hub(request, reply) }
        if request.path == "/link" { return reply("200 OK", "text/html", page) }
        if request.method == "DELETE", request.path == "/api/matgame/account", let token = request.token, accounts[token] != nil {
            accounts[token] = nil
            pilot = nil
            return reply("204 No Content", "text/plain", "")
        }
        let (status, answer) = api(request)
        let isSlow = ["/api/matgame/account/upgrade", "/api/matgame/token/revoke"].contains(request.path)
        queue.asyncAfter(deadline: .now() + (isSlow ? delay : 0)) { reply(status, "application/json", Self.text(answer)) }
    }

    private static func text(_ json: Any) -> String {
        String(decoding: (try? JSONSerialization.data(withJSONObject: json)) ?? Data("{}".utf8), as: UTF8.self)
    }

    private let page = """
    <!doctype html><html lang="de"><meta name="viewport" content="width=device-width,initial-scale=1"><title>MatGame</title>
    <body style="font:19px system-ui;text-align:center;padding:24px;background:#0f1726;color:#fff">
    <h1>Testmaster</h1><p>Stimmt der Code mit dem in der App überein?</p><p style="font:700 32px ui-monospace">\(TestMaster.code)</p></body></html>
    """

    // MARK: The host API and the game API

    private func api(_ request: Request) -> (status: String, answer: Any) {
        let account = request.token.flatMap { accounts[$0] }
        func signIn(_ token: String, _ account: [String: Any]) -> (String, Any) {
            accounts[token] = account
            return ("200 OK", ["token": token, "account": account])
        }
        switch request.path {
        case "/.well-known/matgame":
            let game = ["id": "vectorwings", "path": "/vectorwings", "status": "ok"]
            return ("200 OK", ["kind": "matgame", "protocol": 1, "name": "Testmaster", "games": [game]] as [String: Any])
        case "/api/matgame/session":
            return ("200 OK", session(account))
        case "/api/matgame/token/guest":
            guests += 1
            return signIn("guest-\(guests)", ["id": guests, "name": request.json["name"] ?? "", "isAdmin": false, "isGuest": true])
        case "/api/matgame/account/upgrade":
            guard let token = request.token, var account else { return ("401 Unauthorized", ["error": "Bitte melde dich an."]) }
            guard let password = request.json["password"] as? String, password.count >= 8 else {
                return ("400 Bad Request", ["error": "Das Passwort braucht mindestens 8 Zeichen.", "field": "Password"])
            }
            account["name"] = request.json["displayName"]
            account["isGuest"] = false
            accounts[token] = account
            return ("200 OK", session(account))
        case "/api/matgame/token/revoke":
            if let token = request.token { accounts[token] = nil }
            return ("200 OK", [:] as [String: Any])
        case "/api/matgame/device/start":
            let link = "\(url)/link?code=\(Self.code)"
            return ("200 OK", ["code": Self.code, "deviceCode": "secret", "verifyUrl": link, "interval": 1, "expiresIn": 600] as [String: Any])
        case "/api/matgame/device/poll":
            asked += 1
            guard isConfirmed else { return ("202 Accepted", ["pending": true]) }
            return signIn("test-token", ["id": 700, "name": "Testkonto", "isAdmin": false, "isGuest": false])
        case "/vectorwings/api/progress", "/vectorwings/api/profile":
            guard account != nil else { return ("401 Unauthorized", ["error": "Bitte melde dich an."]) }
            if request.method == "PUT" { pilot = request.json }
            return ("200 OK", ["matches": 3, "missions": 1, "bestScore": 4200, "cleared": [0], "best": ["0": 4200], "medals": [] as [Int], "granted": [] as [Int],
                               "unlocked": [0, 1], "pilot": pilot ?? NSNull()] as [String: Any])
        default:
            return ("404 Not Found", [:] as [String: Any])
        }
    }

    private func session(_ account: [String: Any]?) -> [String: Any] {
        ["account": account ?? NSNull(), "guests": true]
    }

    // MARK: The hub (SignalR): JSON messages that end with U+001E. The page polls, and an answer waits for the next poll.

    private func hub(_ request: Request, _ reply: @escaping Reply) {
        let send = { (text: String) in reply("200 OK", "text/plain", text) }
        if request.path.hasSuffix("/negotiate") {
            let id = "connection-\(mail.count + 1)"
            mail[id] = []
            let transport: [String: Any] = ["transport": "LongPolling", "transferFormats": ["Text"]]
            return reply("200 OK", "application/json",
                         Self.text(["connectionId": id, "connectionToken": id, "negotiateVersion": 1, "availableTransports": [transport]] as [String: Any]))
        }
        let id = request.query.components(separatedBy: "&").first { $0.hasPrefix("id=") }.map { String($0.dropFirst(3)) } ?? ""
        switch request.method {
        case "GET":
            // the first poll only opens the connection
            if opened.insert(id).inserted { send("") } else { poll(id, until: .now() + 5, send) }
        case "POST":
            for part in request.body.split(separator: 0x1e) {
                guard let message = (try? JSONSerialization.jsonObject(with: Data(part))) as? [String: Any] else { continue }
                if message["protocol"] != nil { mail[id]?.append("{}") }
                guard let call = message["invocationId"], !isSilent else { continue }
                var answer: [String: Any] = ["type": 3, "invocationId": call]
                if isStumbling { answer["error"] = "An unexpected error occurred invoking the call on the server." } else { answer["result"] = result(of: message) }
                mail[id]?.append(Self.text(answer))
            }
            send("")
        default:
            send("")
        }
    }

    /// No open games, and the way of one pilot into the air: his lobby, then a single frame of the flight. The game goes on from there by itself.
    private func result(of message: [String: Any]) -> Any {
        switch message["target"] as? String {
        case "List": return [] as [Int]
        case "Create":
            crew = (message["arguments"] as? [Any])?[2] as? Bool ?? true
            return seat("Lobby", at: 0)
        case "Start": return seat("Playing", at: 12)
        default: return NSNull()
        }
    }

    private func seat(_ state: String, at time: Int) -> [String: Any] {
        func pilot(_ slot: Int, _ name: String, _ avatar: String, isBot: Bool) -> [String: Any] {
            ["slot": slot, "name": name, "avatar": avatar, "bot": isBot, "ai": isBot, "connected": !isBot, "ship": 0, "st": [Int](repeating: 0, count: 8),
             "shield": 100, "maxShield": 100, "lives": 3, "bombs": 3, "laser": 1, "cores": 0, "score": 0, "hits": 0, "alive": true, "out": false, "invuln": false]
        }
        var pilots = [pilot(0, "Falke", "sola", isBot: false)]
        if state == "Playing", crew { pilots.append(pilot(1, "Brakk", "brakk", isBot: true)) }
        let nothing: [Int] = []
        let frame: [String: Any] = ["code": "TESTER", "state": state, "mode": "Campaign", "mission": 1, "phase": state == "Lobby" ? "lobby" : "stage", "time": time,
                                    "leader": 0, "driver": 0, "humans": 1, "pilots": pilots, "kills": nothing, "dead": NSNull(), "hurt": nothing, "taken": nothing,
                                    "boss": NSNull(), "events": nothing, "success": NSNull(), "winners": nothing]
        return ["slot": 0, "frame": frame]
    }

    private func poll(_ id: String, until end: DispatchTime, _ send: @escaping (String) -> Void) {
        if isAway || isOutgrown || .now() > end { return send("") }
        guard let waiting = mail[id], !waiting.isEmpty else {
            return queue.asyncAfter(deadline: .now() + 0.1) { [weak self] in self?.poll(id, until: end, send) }
        }
        mail[id] = []
        send(waiting.map { $0 + "\u{1e}" }.joined())
    }
}
