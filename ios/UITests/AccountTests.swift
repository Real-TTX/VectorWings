import XCTest

/// KONTO, the screen for the one master behind the app, against a master in the test itself: the guest the app signs in by itself, an account made of him,
/// the sign-in in the browser, and a connection that comes and goes.
final class AccountTests: GameTestCase {
    private var master: TestMaster!

    override func tearDown() {
        master?.stop()
        super.tearDown()
    }

    private func start(away: Bool = false, knowsPilot: Bool = true) throws {
        master = try TestMaster(away: away, knowsPilot: knowsPilot)
        launch(server: master.url)
        begin()
    }

    /// The code above the page of the master.
    private var pageCode: XCUIElement { app.descendants(matching: .any).matching(identifier: "pageCode").firstMatch }

    private func openSignIn() {
        button("MIT MATGAME-KONTO ANMELDEN").tap()
        line("Dein Fortschritt als Gast geht nicht mit.")
        button("ANMELDEN").tap()
        wait(until: { self.pageCode.exists }, "the page of the sign-in does not open")
        XCTAssertTrue(pageCode.label.contains(TestMaster.code), pageCode.label)
    }

    /// Taps the button of Safari, which speaks the language of the simulator.
    private func closeSafari() {
        let close = app.buttons.matching(NSPredicate(format: "identifier IN %@", ["Close", "Schließen", "Done", "Fertig"])).firstMatch
        var last = CGRect.null
        wait(until: {
            guard close.exists, close.isHittable else { return false }
            // the page slides in, and a tap misses a button that still moves
            defer { last = close.frame }
            return close.frame == last
        }, "Safari shows no button to close it")
        // in the middle of it: close.tap() does nothing on an iPhone, where Safari's address field reaches over the button
        close.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5)).tap()
        wait(until: { !self.pageCode.exists }, "the page of the sign-in stays")
    }

    /// A question first, because the progress of the guest stays behind. Closing the page of the master ends the sign-in, confirming there signs in.
    func testGuestSignsInWithAnAccount() throws {
        try start()
        button("KONTO").tap()
        line("Du fliegst als Gast.")
        button("KONTO ANLEGEN")
        assertNoKeyPrompts("account")
        shot("account-guest")
        button("MIT MATGAME-KONTO ANMELDEN").tap()
        line("Dein Fortschritt als Gast geht nicht mit.")
        shot("account-question")
        button("ABBRECHEN").tap()

        openSignIn()
        line("Stimmt der Code")
        shot("account-page")
        closeSafari()
        line("Du fliegst als Gast.")
        let asked = master.questions
        wait(3)
        XCTAssertEqual(master.questions, asked, "the game goes on asking after the page was closed")

        openSignIn()
        master.confirm()
        wait(until: { !self.pageCode.exists }, "the page of the sign-in does not go away by itself")
        line("Angemeldet als Testkonto.")
        button("KAMPAGNE")
        shot("signed-in")
        button("KONTO").tap()
        line("Fortschritt und Medaillen liegen in deinem MatGame-Konto.")
        shot("account-signed-in")
        button("ABMELDEN").tap()
        line("Abgemeldet. Du fliegst wieder als Gast.")
        button("MIT MATGAME-KONTO ANMELDEN")
        shot("account-signed-out")
    }

    /// MatGame has forgotten the device: the app flies on as a new guest, and the title says how the pilot gets back to his progress, only once.
    func testAForgottenAccountSaysSo() throws {
        try start()
        button("KONTO").tap()
        openSignIn()
        master.confirm()
        line("Angemeldet als Testkonto.")
        // the page writes what it remembers to the disk a moment later
        wait(3)
        let sentence = "Du bist abgemeldet und fliegst als Gast. Melde dich unter KONTO wieder an."
        launch(server: master.url, fresh: false)
        button("START DRÜCKEN")
        wait(5)
        assertNoLine(sentence)

        master.forget()
        launch(server: master.url, fresh: false)
        line(sentence)
        shot("title-signed-out")
        begin()
        button("KONTO").tap()
        line("Du fliegst als Gast.")
        button("MIT MATGAME-KONTO ANMELDEN")

        wait(3)
        launch(server: master.url, fresh: false)
        button("START DRÜCKEN")
        wait(5)
        assertNoLine(sentence)
    }

    /// MULTIPLAYER without an open game, and when the list did not come: each says what helps.
    func testMultiplayerWithoutAGame() throws {
        try start()
        button("MULTIPLAYER").tap()
        line("Gerade fliegt niemand.")
        shot("multiplayer-empty")
        master.stumble(true)
        button("AKTUALISIEREN").tap()
        line("Die Partien konnten nicht geladen werden.")
        assertNoLine("Gerade fliegt niemand.")
        assertNoLine("Das hat nicht geklappt")
        shot("multiplayer-failed")
        master.stumble(false)
        button("ERNEUT VERSUCHEN").tap()
        line("Gerade fliegt niemand.")
        button("‹ ZURÜCK").tap()
        button("KAMPAGNE")
    }

    /// The same pilot goes on with an account. The form shows what MatGame says about the password, and that it waits for MatGame.
    func testGuestBecomesAnAccount() throws {
        try start()
        button("KONTO").tap()
        button("KONTO ANLEGEN").tap()
        line("Dein Fortschritt bleibt.")
        shot("account-form")
        let name = app.webViews.textFields["ANMELDENAME"], password = app.webViews.secureTextFields["PASSWORT"]
        name.tap()
        name.typeText("falke")
        password.tap()
        password.typeText("kurz")
        shot("account-form-keyboard")
        password.typeText("\n")
        line("Das Passwort braucht mindestens 8 Zeichen.")
        shot("account-form-refused")
        master.dawdle(5)
        password.tap()
        password.typeText("undlang\n")
        line("Moment …")
        assertNoLine("ABBRECHEN")
        shot("account-working")
        line("Angemeldet als Falke.")
        shot("account-made")
        button("‹ ZURÜCK").tap()
        button("KAMPAGNE")
    }

    /// The App Store wants it inside the app: whoever makes an account there can delete it there. The game asks first and goes on as a new guest.
    func testAnAccountIsDeleted() throws {
        try start()
        button("KONTO").tap()
        button("KONTO ANLEGEN").tap()
        let name = app.webViews.textFields["ANMELDENAME"], password = app.webViews.secureTextFields["PASSWORT"]
        name.tap()
        name.typeText("falke")
        password.tap()
        password.typeText("langgenug\n")
        line("Angemeldet als Falke.")
        button("KONTO LÖSCHEN").tap()
        line("Konto Falke löschen?")
        shot("account-delete")
        button("ABBRECHEN").tap()
        line("Angemeldet als Falke.")
        button("KONTO LÖSCHEN").tap()
        button("ENDGÜLTIG LÖSCHEN").tap()
        line("Du fliegst als Gast.")
        shot("account-deleted")
        button("KONTO LÖSCHEN").tap()
        line("Gastkonto löschen?")
    }

    /// Without the master the pilot flies offline. The app finds it again by itself when he comes back, and says so. KONTO shows it all along. On a phone the
    /// main menu has no room for the line about the connection, there a notice says that it broke. The pilot file goes along: nobody is asked for it twice.
    func testConnectionComesAndGoes() throws {
        try start(away: true, knowsPilot: false)
        button("AKTE SPEICHERN").tap()
        button("KONTO").tap()
        line("Du fliegst offline mit der Crew.")
        line("OFFLINE")
        master.back()
        button("ERNEUT VERBINDEN").tap()
        button("KAMPAGNE")
        XCTAssertEqual(master.callsign, "Pilot")
        button("KONTO").tap()
        line("Du fliegst als Gast.")
        line("MATGAME ONLINE")
        button("‹ ZURÜCK").tap()
        button("KAMPAGNE")

        master.leave()
        line("Verbindung unterbrochen. Das Spiel versucht es weiter …", timeout: 40)
        shot("connection-breaks")
        line("Verbindung verloren.", timeout: 40)
        button("KONTO").tap()
        button("ERNEUT VERBINDEN")
        line("OFFLINE")
        shot("connection-lost")
        master.back()
        XCUIDevice.shared.press(.home)
        wait(2)
        app.activate()
        line("Wieder mit MatGame verbunden.")
        line("Du fliegst als Gast.")
        line("MATGAME ONLINE")
        shot("connection-back")
    }

    /// Whoever is alone flies at once. A squadron of friends comes from MULTIPLAYER and meets in the lobby first, and whoever leaves it does not wait for a network that
    /// has gone quiet. When the connection breaks in the air the pilot reads it there, before the flight ends and he goes on offline.
    func testTheConnectionBreaksInTheAir() throws {
        try start()
        button("MULTIPLAYER").tap()
        line("EIGENE STAFFEL")
        shot("multiplayer")
        app.webViews.buttons["KAMPAGNE"].firstMatch.tap()
        button("LOBBY ÖFFNEN")
        wait(2)
        button("LOBBY ÖFFNEN").tap()
        line("Teile den Raumcode mit deiner Staffel. Freie Plätze fliegt die Crew.")
        line("FREI · BRAKK")
        shot("lobby")
        master.fallSilent(true)
        button("VERLASSEN").tap()
        line("Moment …")
        shot("lobby-leaving")
        button("LOBBY ÖFFNEN")
        XCTAssertFalse(app.webViews.buttons["VERLASSEN"].exists, "the lobby stays behind the chart")

        master.fallSilent(false)
        button("MENÜ").tap()
        button("KAMPAGNE").tap()
        button("STARTEN")
        wait(2)
        shot("map-online")
        button("STARTEN").tap()
        button("Pause")
        master.leave()
        line("Verbindung unterbrochen. Das Spiel versucht es weiter …", timeout: 40)
        shot("flight-connection-breaks")
        button("Pause").tap()
        line("Die Partie läuft weiter, auch dein Schiff.")
        shot("pause-connection-breaks")
        line("Verbindung verloren. Du fliegst offline mit der Crew weiter.", timeout: 40)
        button("STARTEN")
        shot("map-connection-lost")
    }

    /// The master gets an update while the pilot is online, and this app is too old for it: he goes on offline, and KONTO says what helps. He has never flown
    /// offline before, but his file came along: KONTO leads back into the menu, not to the pilot file. The next start says it on the title.
    func testTheMasterWantsANewerApp() throws {
        try start()
        button("KONTO").tap()
        line("Du fliegst als Gast.")
        master.outgrow()
        let sentence = "Diese Version ist zu alt. Aktualisiere VectorWings, dann geht es wieder."
        line(sentence, timeout: 40)
        XCTAssertFalse(app.webViews.staticTexts[sentence].exists, "a notice says the same over KONTO")
        line("Bis dahin fliegst du offline.")
        line("UPDATE NÖTIG")
        assertNoLine("ERNEUT VERBINDEN")
        shot("account-outdated")
        button("‹ ZURÜCK").tap()
        button("KAMPAGNE")

        launch(server: master.url)
        XCTAssertTrue(app.webViews.staticTexts[sentence].waitForExistence(timeout: 20), "no notice on the title")
        shot("title-outdated")
        begin()
        button("AKTE SPEICHERN")
    }
}
