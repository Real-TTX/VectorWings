import XCTest

/// The app on a fresh install, as on a phone, and what every test needs to find its way through the page of the game.
/// Screenshots go to SCREENSHOT_DIR (scripts/build.sh screenshots).
class GameTestCase: XCTestCase {
    private(set) var app: XCUIApplication!
    private var shots = 0

    override func setUp() {
        super.setUp()
        continueAfterFailure = false
        XCUIDevice.shared.orientation = .landscapeLeft
    }

    /// `server`: the master the app plays against, https://offline.invalid never answers. `fresh`: as after the installation, otherwise the app goes on with
    /// what its last start has left behind. `query`: a preview of the page (CLAUDE.md).
    func launch(server: String? = nil, fresh: Bool = true, query: String? = nil) {
        app = XCUIApplication()
        if fresh { app.launchEnvironment["MATGAME_RESET"] = "1" }
        let environment = ProcessInfo.processInfo.environment
        if let server = server ?? environment["MATGAME_SERVER"] { app.launchEnvironment["MATGAME_SERVER"] = server }
        if let query = query ?? environment["MATGAME_QUERY"] { app.launchEnvironment["MATGAME_QUERY"] = query }
        app.launch()
        XCTAssertTrue(app.webViews.firstMatch.waitForExistence(timeout: 20))
    }

    // MARK: Pictures

    func shot(_ name: String) {
        let png = XCUIScreen.main.screenshot().pngRepresentation
        let attachment = XCTAttachment(data: png, uniformTypeIdentifier: "public.png")
        attachment.name = name
        attachment.lifetime = .keepAlways
        add(attachment)
        guard let dir = ProcessInfo.processInfo.environment["SCREENSHOT_DIR"] else { return }
        shots += 1
        try? png.write(to: URL(fileURLWithPath: dir).appendingPathComponent(String(format: "%02d-%@.png", shots, name)))
    }

    func dump(_ name: String) {
        guard let dir = ProcessInfo.processInfo.environment["SCREENSHOT_DIR"] else { return }
        try? app.debugDescription.write(to: URL(fileURLWithPath: dir).appendingPathComponent(name + ".txt"), atomically: true, encoding: .utf8)
    }

    /// With the picture and everything on the screen on one line: build.sh prints only the lines with an error.
    func fail(_ message: String) {
        shot("Fehler")
        XCTFail("\(message) \(app.debugDescription.replacingOccurrences(of: "\n", with: " ⏎ "))")
    }

    // MARK: Waiting

    func wait(_ seconds: TimeInterval) {
        let until = Date().addingTimeInterval(seconds)
        while Date() < until { RunLoop.current.run(until: Date().addingTimeInterval(0.2)) }
    }

    func wait(_ timeout: TimeInterval = 15, until condition: @escaping () -> Bool, _ message: String) {
        let met = XCTNSPredicateExpectation(predicate: NSPredicate { _, _ in condition() }, object: nil)
        if XCTWaiter().wait(for: [met], timeout: timeout) != .completed { fail(message) }
    }

    // MARK: The page

    /// From the title into the game. The button says LÄDT … until the game behind it listens.
    func begin() {
        button("START DRÜCKEN").tap()
    }

    @discardableResult
    func button(_ label: String, timeout: TimeInterval = 20) -> XCUIElement {
        let match = app.webViews.buttons.matching(NSPredicate(format: "label BEGINSWITH %@", label)).firstMatch
        if !match.waitForExistence(timeout: timeout) { fail("no button \(label)") }
        return match
    }

    private func lines(with part: String) -> XCUIElementQuery {
        app.webViews.descendants(matching: .any).matching(NSPredicate(format: "label CONTAINS %@", part))
    }

    /// Waits for a line on the page that contains `part`.
    @discardableResult
    func line(_ part: String, timeout: TimeInterval = 20) -> XCUIElement {
        let match = lines(with: part).firstMatch
        if !match.waitForExistence(timeout: timeout) { fail("the page does not say \(part)") }
        return match
    }

    func assertNoLine(_ part: String) {
        if lines(with: part).firstMatch.exists { fail("the page says \(part)") }
    }

    /// No keyboard or gamepad prompts on a touch screen.
    func assertNoKeyPrompts(_ screen: String) {
        for key in ["ENTER", "ESC"] {
            let text = app.webViews.staticTexts.matching(NSPredicate(format: "label == %@", key)).firstMatch
            XCTAssertFalse(text.exists && text.isHittable, "key prompt \(key) on \(screen)")
        }
    }
}
