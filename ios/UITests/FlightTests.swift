import XCTest

/// The way into a flight: no key prompts, touch back buttons, the fixed master.
/// - testOfflineFlight: the master is unreachable (https://offline.invalid): offline with the crew through the menus into chapter 1, and into the pause menu.
/// - testOnlineGuestArena (only with MATGAME_ONLINE=1, it makes a guest on the master): signed in as a guest by itself, the KONTO screen, a short Kernjagd.
final class FlightTests: GameTestCase {
    /// Title → offline (the master does not answer) → the pilot file → hangar and back → campaign (prologue skipped) → chapter 1 with the crew → pause.
    func testOfflineFlight() {
        launch(server: "https://offline.invalid")
        shot("loading")
        wait(3)
        assertNoKeyPrompts("title")
        shot("title")
        begin()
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
        button("Pause").tap()
        line("Das Spiel ist angehalten.")
        shot("pause")
        button("WEITERFLIEGEN").tap()
        wait(until: { !self.app.webViews.buttons["WEITERFLIEGEN"].exists }, "the pause menu stays")
        // a call, or a look at another app: the flight waits in the pause menu
        XCUIDevice.shared.press(.home)
        wait(2)
        app.activate()
        line("Das Spiel ist angehalten.")
        shot("pause-after-another-app")
        button("PARTIE VERLASSEN").tap()
        button("STARTEN")
    }

    /// After a flight the whole result is in sight, from the title to the button, also on a phone lying on its side. A preview: the last seconds of an arena.
    func testResultFitsTheScreen() {
        launch(server: "https://offline.invalid", query: "preview=1&mode=Timed&t=178")
        let close = button("WEITER", timeout: 60)
        wait(2)
        shot("result")
        XCTAssertTrue(close.isHittable, "WEITER is out of reach")
        XCTAssertTrue(app.webViews.staticTexts["TREFFER AUF ZEIT"].firstMatch.isHittable, "the title of the result is out of sight")
    }

    /// Who made the app, its version and the pages behind it, nothing about a mouse, and what KONTO and MULTIPLAYER say without a connection.
    func testOptionsAndAccountOffline() {
        launch(server: "https://offline.invalid")
        begin()
        let save = button("AKTE SPEICHERN")
        XCTAssertTrue(save.isHittable, "the first page of a new pilot has no way on")
        save.tap()
        button("MULTIPLAYER").tap()
        line("Multiplayer braucht eine Verbindung zu MatGame.")
        shot("multiplayer-offline")
        button("OPTIONEN").tap()
        line("Version ")
        XCTAssertGreaterThanOrEqual(line("OPTIONEN").frame.minY, 0, "the options open scrolled down")
        shot("options")
        for page in ["DATENSCHUTZERKLÄRUNG", "HILFE UND SUPPORT", "IMPRESSUM"] { button(page) }
        line("VectorWings iOS · © 2026 Matthias Schmoldt")
        line("COCKPIT-KAMERA")
        assertNoLine("MAUSSTEUERUNG")
        app.swipeUp()
        app.swipeUp()
        wait(1)
        XCTAssertTrue(button("IMPRESSUM").isHittable, "the end of the options is out of reach")
        XCTAssertTrue(button("‹ ZURÜCK").isHittable, "no way back from the end of the options")
        shot("options-about")
        button("‹ ZURÜCK").tap()
        button("STEUERUNG").tap()
        line("Links aufsetzen und ziehen.")
        assertNoKeyPrompts("help")
        shot("help")
        button("‹ ZURÜCK").tap()
        button("KONTO").tap()
        line("Du fliegst offline mit der Crew.")
        shot("account-offline")
        button("ERNEUT VERBINDEN").tap()
        line("Keine Verbindung zu MatGame. Versuch es gleich noch einmal.")
        button("‹ ZURÜCK").tap()
        button("KAMPAGNE")
    }

    /// Only with MATGAME_ONLINE=1: each run makes a guest account on the master.
    func testOnlineGuestArena() throws {
        try XCTSkipUnless(ProcessInfo.processInfo.environment["MATGAME_ONLINE"] == "1", "MATGAME_ONLINE=1 plays online as a guest")
        launch()
        wait(3)
        shot("online-title")
        begin()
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
        XCTAssertTrue(button("MIT MATGAME-KONTO ANMELDEN").exists)
        button("‹ ZURÜCK").tap()
        wait(2)
        button("KERNJAGD").tap()
        // alone there is no lobby: the arena starts at once
        let pause = button("Pause")
        XCTAssertTrue(pause.waitForExistence(timeout: 20), "the arena does not start")
        XCTAssertFalse(app.webViews.buttons["STARTEN"].exists, "a lobby for a pilot alone")
        wait(3)
        shot("online-arena")
        // alone the pause stops the flight on the master too
        pause.tap()
        wait(1)
        let before = clock()
        wait(4)
        shot("online-pause")
        XCTAssertNotNil(before)
        XCTAssertEqual(before, clock(), "the clock runs in the pause")
    }

    /// The time left in the arena as the head-up display shows it.
    private func clock() -> String? {
        app.webViews.staticTexts.matching(NSPredicate(format: "label MATCHES %@", "[0-9]:[0-9]{2}")).firstMatch.label
    }
}
