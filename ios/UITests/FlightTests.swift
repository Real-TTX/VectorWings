import XCTest

/// The app on a fresh install: an offline flight with the crew, and online as a guest on the default master (games.rltx.de). Screenshots go to SCREENSHOT_DIR (scripts/build.sh screenshots).
final class FlightTests: XCTestCase {
    private var app: XCUIApplication!
    private var shots = 0

    override func setUp() {
        continueAfterFailure = false
        XCUIDevice.shared.orientation = .landscapeLeft
        app = XCUIApplication()
        app.launchEnvironment["MATGAME_RESET"] = "1"
        if let query = ProcessInfo.processInfo.environment["MATGAME_QUERY"] { app.launchEnvironment["MATGAME_QUERY"] = query }
        app.launch()
    }

    private func shot(_ name: String) {
        let png = XCUIScreen.main.screenshot().pngRepresentation
        let attachment = XCTAttachment(data: png, uniformTypeIdentifier: "public.png")
        attachment.name = name
        attachment.lifetime = .keepAlways
        add(attachment)
        guard let dir = ProcessInfo.processInfo.environment["SCREENSHOT_DIR"] else { return }
        shots += 1
        try? png.write(to: URL(fileURLWithPath: dir).appendingPathComponent(String(format: "%02d-%@.png", shots, name)))
    }

    private func wait(_ seconds: TimeInterval) {
        let until = Date().addingTimeInterval(seconds)
        while Date() < until { RunLoop.current.run(until: Date().addingTimeInterval(0.2)) }
    }

    private func button(_ label: String, timeout: TimeInterval = 20) -> XCUIElement {
        let match = app.webViews.buttons.matching(NSPredicate(format: "label BEGINSWITH %@ OR label BEGINSWITH %@", label, "▶ " + label)).firstMatch
        XCTAssertTrue(match.waitForExistence(timeout: timeout), "no button \(label)")
        return match
    }

    private func dump(_ name: String) {
        guard let dir = ProcessInfo.processInfo.environment["SCREENSHOT_DIR"] else { return }
        try? app.debugDescription.write(to: URL(fileURLWithPath: dir).appendingPathComponent(name + ".txt"), atomically: true, encoding: .utf8)
    }

    /// Title → offline against the crew → the pilot file → campaign (prologue skipped) → chapter 1 in flight with the crew.
    func testOfflineFlight() {
        button("▶START DRÜCKEN").tap()
        wait(2)
        shot("pilot")
        button("OFFLINE GEGEN DIE CREW").tap()
        wait(3)
        shot("profile")
        button("AKTE SPEICHERN").tap()
        wait(4)
        shot("main")
        button("KAMPAGNE").tap()
        wait(4)
        let skip = app.webViews.buttons.matching(NSPredicate(format: "label BEGINSWITH %@", "Überspringen")).firstMatch
        if skip.waitForExistence(timeout: 6) {
            shot("prologue")
            skip.tap()
            wait(3)
        }
        shot("map")
        dump("map")
        button("STARTEN").tap()
        wait(10)
        shot("flight-start")
        // steer and fire with the touch controls: a drag on the left half, then a hold on the right
        let left = app.coordinate(withNormalizedOffset: CGVector(dx: 0.2, dy: 0.6))
        left.press(forDuration: 0.3, thenDragTo: app.coordinate(withNormalizedOffset: CGVector(dx: 0.28, dy: 0.45)))
        wait(6)
        shot("flight")
        dump("flight")
        wait(15)
        shot("flight-later")
    }

    /// Online on the default master as a guest: the hub through the shell (CORS, SignalR, device token), a short Kernjagd with bots.
    /// Only with MATGAME_ONLINE=1: each run makes a guest account on the master.
    func testOnlineGuestArena() throws {
        try XCTSkipUnless(ProcessInfo.processInfo.environment["MATGAME_ONLINE"] == "1", "MATGAME_ONLINE=1 plays online as a guest")
        button("▶START DRÜCKEN").tap()
        let name = app.webViews.textFields.firstMatch
        XCTAssertTrue(name.waitForExistence(timeout: 20))
        name.tap()
        name.typeText("iOS-Test")
        button("ALS GAST STARTEN").tap()
        wait(4)
        shot("online-after-guest")
        let save = app.webViews.buttons.matching(NSPredicate(format: "label BEGINSWITH %@", "AKTE SPEICHERN")).firstMatch
        if save.waitForExistence(timeout: 5) { save.tap(); wait(3) }
        shot("online-main")
        button("KERNJAGD").tap()
        wait(4)
        shot("online-lobby")
        dump("online-lobby")
        // on a phone lying on its side the lobby is taller than the screen: its buttons come up with a swipe
        app.webViews.firstMatch.swipeUp()
        wait(1)
        shot("online-lobby-scrolled")
        button("STARTEN").tap()
        wait(12)
        shot("online-arena")
        dump("online-arena")
    }
}
