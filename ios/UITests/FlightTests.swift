import XCTest

/// The app on a fresh install, as on a phone: no key prompts, touch back buttons, the fixed master.
/// - testOfflineFlight: the master is unreachable (MATGAME_SERVER=https://offline.invalid): offline with the crew through the menus into chapter 1.
/// - testOnlineGuestArena (only with MATGAME_ONLINE=1, it makes a guest on the master): signed in as a guest by itself, the KONTO screen, a short Kernjagd.
/// Screenshots go to SCREENSHOT_DIR (scripts/build.sh screenshots).
final class FlightTests: XCTestCase {
    private var app: XCUIApplication!
    private var shots = 0

    override func setUp() {
        continueAfterFailure = false
        XCUIDevice.shared.orientation = .landscapeLeft
    }

    private func launch(server: String? = nil) {
        app = XCUIApplication()
        app.launchEnvironment["MATGAME_RESET"] = "1"
        let environment = ProcessInfo.processInfo.environment
        if let server = server ?? environment["MATGAME_SERVER"] { app.launchEnvironment["MATGAME_SERVER"] = server }
        if let query = environment["MATGAME_QUERY"] { app.launchEnvironment["MATGAME_QUERY"] = query }
        app.launch()
        XCTAssertTrue(app.webViews.firstMatch.waitForExistence(timeout: 20))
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

    private func dump(_ name: String) {
        guard let dir = ProcessInfo.processInfo.environment["SCREENSHOT_DIR"] else { return }
        try? app.debugDescription.write(to: URL(fileURLWithPath: dir).appendingPathComponent(name + ".txt"), atomically: true, encoding: .utf8)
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

    /// No keyboard or gamepad prompts on a touch screen.
    private func assertNoKeyPrompts(_ screen: String) {
        for key in ["ENTER", "ESC"] {
            let text = app.webViews.staticTexts.matching(NSPredicate(format: "label == %@", key)).firstMatch
            XCTAssertFalse(text.exists && text.isHittable, "key prompt \(key) on \(screen)")
        }
    }

    /// Title → offline (the master does not answer) → the pilot file → hangar and back → campaign (prologue skipped) → chapter 1 with the crew.
    func testOfflineFlight() {
        launch(server: "https://offline.invalid")
        wait(3)
        assertNoKeyPrompts("title")
        shot("title")
        button("▶START DRÜCKEN").tap()
        wait(3)
        shot("profile")
        assertNoKeyPrompts("profile")
        button("AKTE SPEICHERN").tap()
        wait(4)
        shot("main")
        // fast taps in the menu (empty space beside the buttons) must not zoom the page
        let empty = app.coordinate(withNormalizedOffset: CGVector(dx: 0.55, dy: 0.5))
        for _ in 0..<4 { empty.doubleTap() }
        wait(1)
        shot("main-after-double-taps")
        button("HANGAR").tap()
        wait(3)
        shot("hangar")
        assertNoKeyPrompts("hangar")
        button("‹ ZURÜCK").tap()
        wait(2)
        button("KAMPAGNE").tap()
        wait(4)
        let skip = app.webViews.buttons.matching(NSPredicate(format: "label BEGINSWITH %@", "Überspringen")).firstMatch
        if skip.waitForExistence(timeout: 6) {
            shot("prologue")
            skip.tap()
            wait(3)
        }
        shot("map")
        button("STARTEN").tap()
        wait(10)
        shot("flight-start")
        let left = app.coordinate(withNormalizedOffset: CGVector(dx: 0.2, dy: 0.6))
        left.press(forDuration: 0.3, thenDragTo: app.coordinate(withNormalizedOffset: CGVector(dx: 0.28, dy: 0.45)))
        wait(3)
        // hammering the fire button and tapping the sky twice must not zoom either
        let fire = app.coordinate(withNormalizedOffset: CGVector(dx: 0.9, dy: 0.8))
        for _ in 0..<15 { fire.tap() }
        for _ in 0..<3 { fire.doubleTap() }
        app.coordinate(withNormalizedOffset: CGVector(dx: 0.6, dy: 0.3)).doubleTap()
        wait(2)
        shot("flight-after-fast-taps")
        wait(3)
        shot("flight")
    }

    /// Only with MATGAME_ONLINE=1: each run makes a guest account on the master.
    func testOnlineGuestArena() throws {
        try XCTSkipUnless(ProcessInfo.processInfo.environment["MATGAME_ONLINE"] == "1", "MATGAME_ONLINE=1 plays online as a guest")
        launch()
        wait(3)
        shot("online-title")
        button("▶START DRÜCKEN").tap()
        wait(3)
        shot("online-after-start")
        dump("online-after-start")
        let name = app.webViews.textFields.firstMatch
        XCTAssertTrue(name.waitForExistence(timeout: 20))
        name.tap()
        name.typeText("iOS-Test")
        shot("online-profile")
        button("AKTE SPEICHERN").tap()
        wait(4)
        shot("online-main")
        button("KONTO").tap()
        wait(3)
        shot("online-account")
        assertNoKeyPrompts("account")
        XCTAssertTrue(button("MATGAME-KONTO VERKNÜPFEN").exists)
        button("‹ ZURÜCK").tap()
        wait(2)
        button("KERNJAGD").tap()
        wait(4)
        shot("online-lobby")
        dump("online-lobby")
        let start = button("STARTEN")
        XCTAssertTrue(start.isHittable, "STARTEN is off the screen in the lobby")
        start.tap()
        wait(12)
        shot("online-arena")
    }
}
