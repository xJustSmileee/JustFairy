# JustFairy

Ein gemütliches Feengarten-Spiel, nur fürs Handy und nur im Querformat.

Spielen: https://xjustsmileee.github.io/JustFairy/

- 34 Zauberblumen säen, durch Wischen ernten und verbessern, dazu seltene legendäre Blumen züchten
- Feen am Blumenstand ihre Wünsche erfüllen, Markt und Kutsche beliefern
- Sieben Gehege mit Feentieren und acht Werkstätten mit 27 Rezepten
- Garten frei gestalten und neues Land kaufen
- Ziele, Tagesaufgaben, Album, Tag und Nacht
- Freunde besuchen und bei ihnen Blumen pflücken, Feenzirkel gründen, wöchentlicher Wettbewerb, Handel zwischen Spielern
- Auftragstafel mit Boten, Obstbäume, Angelsee, Kristallmine, Bäckerei, Saftbar und Schmiede
- Glücksrad, Schatztruhen, Haustiere, Helfer Pip, Meistersterne und Erfolge
- Die Fee Tilia zeigt am Anfang Schritt für Schritt, wie alles geht

Alles wächst weiter, auch wenn das Spiel geschlossen ist. Der Spielstand liegt auf dem eigenen Handy. Wer online mitspielt, schickt Namen, Stufe und Gartenansicht an den Server, damit andere sie sehen können. Das Konto lässt sich in den Einstellungen löschen.

## Technik

Reines HTML, CSS und JavaScript ohne Bibliotheken. Die Spielwerte stehen in `js/data.js`, die Regeln in `js/rules.js`, die Gartenansicht in `js/world.js`. Der Online-Teil steckt in `js/net.js`, der Server (Supabase) in `server/setup.sql`. Bei jeder neuen Version die Nummer in `sw.js` erhöhen.
Die Grafiken wurden mit ChatGPT erstellt.
