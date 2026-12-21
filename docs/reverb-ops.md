# Reverb Betrieb (WebSocket-Server)

Live-Updates im Operator-Portal laufen über Laravel Reverb. Dieses Dokument
beschreibt den Betrieb des `reverb`-Containers und die nötige Konfiguration.

## Container

Der `reverb`-Service (`CONTAINER_ROLE=reverb`) fährt beim Start
`php artisan reverb:start --host=0.0.0.0 --port=8080`. Der WebSocket-Server
lauscht damit containerintern auf Port `8080`. In `docker/compose.yaml` ist der
Service analog zu `worker` aufgebaut (gleiches Image, `env_file: .env`,
`depends_on: redis (service_healthy)`).

**Der Port wird nicht am Host veröffentlicht.** Der Service nutzt
`expose: ['8080']`, ist also nur im Compose-Netz erreichbar; der öffentliche
Zugang läuft ausschließlich über den Reverse-Proxy (siehe unten).

> **Nicht `ports: ['8081:8080']` eintragen.** Diese Form bindet Reverb an *alle*
> Host-Interfaces, am Proxy und an TLS vorbei — und Dockers iptables-Kette
> umgeht eine ufw-artige Host-Firewall, der Port ist also auch dann offen, wenn
> die Firewall ihn verbietet. Weil `REVERB_APP_SECRET` allein private Channels
> autorisiert (siehe „Sicherheit"), ist ein erreichbarer WebSocket-Port ein
> mandantenübergreifender Mitlesekanal *und* eine Publish-Primitive für
> gefälschte Events. Wird der Port lokal wirklich gebraucht (Debugging), dann
> ausschließlich an Loopback: `ports: ['127.0.0.1:8081:8080']`.

**Der Service ist opt-in.** Er liegt hinter dem Compose-Profil `reverb` und wird
von `docker compose up -d` *nicht* gestartet:

```
docker compose --profile reverb up -d
```

Grund: `docker/.env.example` liefert den Broadcasting-Block auskommentiert aus,
eine Standard-Instanz fährt also den `null`-Treiber. `reverb:start` verweigert
in dieser Lage den Start (siehe unten) — unter `restart: unless-stopped` wäre das
eine dauerhafte, unsichtbare Restart-Schleife neben einer gesund aussehenden
Registry. Deshalb gilt für den Service `restart: on-failure:5`: nach fünf
Fehlversuchen bleibt der Container unten, mit dem Grund im Log.

> **Upgrade-Hinweis:** Wer den `reverb`-Container bisher über die
> mitgelieferte Compose-Datei betrieben hat, muss ab jetzt `--profile reverb`
> mitgeben. Ohne das Flag bleiben nur die Live-Updates im Portal aus; die
> Registry selbst ist davon nicht betroffen.

## Verweigerter Start

`reverb:start` bricht ab, wenn

- `BROADCAST_CONNECTION` nicht `reverb` ist (der Container hätte nichts zu
  relayen und wäre nur unauthentifizierte Angriffsfläche), oder
- `REVERB_APP_SECRET` leer ist oder einem in diesem Repository veröffentlichten
  Wert entspricht.

Der Grund wird zusätzlich in den geteilten Cache geschrieben und erscheint unter
*Admin → Status* als Check „Broadcasting (Reverb)". Ein verweigerter Container
ist damit sichtbar, ohne dass jemand dessen Log tailen muss. Läuft der Server
sauber an, wird der Eintrag wieder entfernt.

## Öffentlicher Endpunkt (Prod)

In Produktion wird der WebSocket-Endpunkt **nicht** direkt exponiert, sondern
über den Reverse-Proxy (Traefik/Portainer) mit TLS terminiert. Der Proxy leitet
die öffentliche Domain auf den `reverb`-Container (intern Port `8080`) weiter.

Daraus folgt für die Env:

- `REVERB_HOST` = öffentliche Domain (z.B. `ws.kontorfix.example`)
- `REVERB_SCHEME=https` → der Browser-Client verbindet über `wss://`
- `REVERB_PORT` **nicht setzen.** Ohne Wert gilt `443`, der öffentliche Port des
  Proxys.

`REVERB_PORT` ist der Port der **öffentlichen** Adresse, nicht der Port, auf dem
der Server lauscht. Er wird an drei Stellen gelesen:

- `config/broadcasting.php` (Default `443`): Die App schickt ihre Events per HTTP
  an `REVERB_SCHEME://REVERB_HOST:REVERB_PORT`, also ebenfalls über den Proxy.
- `config/reverb.php`, `apps.*.options.port` (Default `443`): dieselbe Adresse.
- Nur wenn das Image selbst gebaut wird: `docker/compose.yaml` reicht ihn beim
  Image-Build als `VITE_REVERB_PORT` (`${REVERB_PORT:-443}`) durch. Der Wert landet in
  `resources/js/echo.ts` als `wssPort` und ist der Port, den der Browser wählt. Das
  veröffentlichte Image wurde von `.github/workflows/release.yml` mit dessen
  `VITE_REVERB_PORT` gebaut (Default `443`); dort ändert `REVERB_PORT` in der `.env` den
  Browser-Port nicht.

Der Port, auf dem Reverb im Container lauscht, ist ein anderer: `8080`, fest per
`--port=8080` im Entrypoint (`docker/entrypoint.sh`). Ohne dieses Flag, etwa bei
einem lokalen `php artisan reverb:start`, gilt `REVERB_SERVER_PORT`
(`config/reverb.php`, Default `8080`). Diesen Port spricht nur der Proxy an
(`reverb:8080`).

Steht `REVERB_PORT=8080` in der `.env`, publiziert die App an diesen Port, und bei
einem selbst gebauten Image wählt auch der Browser `wss://<host>:8080`. Den Port
bedient hinter dem Proxy niemand: Es kommen keine Events an, bei einem selbst gebauten
Image auch keine Verbindungen. Nur wenn Reverb ohne Proxy direkt
erreichbar ist (reines Dev-Setup, siehe `.env.example`), sind öffentlicher Port
und Server-Port gleich.

## Nötige Environment-Variablen

| Variable | Zweck |
| --- | --- |
| `BROADCAST_CONNECTION=reverb` | Broadcasting läuft über Reverb |
| `REVERB_APP_ID` | App-Identität des Reverb-Servers |
| `REVERB_APP_KEY` | Public Key (auch im Client) |
| `REVERB_APP_SECRET` | **Credential.** Autorisiert die privaten Channels und die Events-API — frisch erzeugen (`openssl rand -hex 32`) |
| `REVERB_ALLOWED_ORIGINS` | Erlaubte Browser-Origins (Default: Host aus `APP_URL`) |
| `REVERB_HOST` | Host, an den der Client verbindet (öffentl. Domain in Prod) |
| `REVERB_PORT` | Öffentlicher Port von `REVERB_HOST` (Default `443`) — hinter dem Proxy nicht setzen |
| `REVERB_SERVER_PORT` | Port, auf dem `reverb:start` lauscht (Default `8080`; im Container fest `--port=8080`) |
| `REVERB_SCHEME` | `https` in Prod, `http` in Dev |
| `VITE_REVERB_APP_KEY` | Client-Spiegel von `REVERB_APP_KEY` |
| `VITE_REVERB_HOST` | Client-Spiegel von `REVERB_HOST` |
| `VITE_REVERB_PORT` | Port, den der **Browser** wählt — beim eigenen Docker-Build aus `REVERB_PORT`, im veröffentlichten Image aus `release.yml` (Default jeweils `443`) |
| `VITE_REVERB_SCHEME` | Client-Spiegel von `REVERB_SCHEME` |

**Wichtig:** Die `VITE_REVERB_*`-Variablen werden von Vite zur **Build-Zeit** in
das Frontend-Bundle eingebacken. Sie müssen daher bereits beim
`npm run build` korrekt gesetzt sein — ein nachträgliches Ändern zur Laufzeit
wirkt nicht.

## Sicherheit

**`REVERB_APP_SECRET` ist die eigentliche Zugangskontrolle — nicht
`routes/channels.php`.** Das Pusher-Protokoll prüft die Berechtigung für einen
privaten Channel *im WebSocket-Server*: Der Client signiert
`<socket_id>:<channel>` per HMAC-SHA256 mit dem App-Secret, Reverb verifiziert
das selbst. Die Gates in `routes/channels.php` werden ausschließlich von Laravels
HTTP-Endpunkt `/broadcasting/auth` ausgewertet, den ein direkter `wss://`-Client
nie aufruft. Dasselbe Secret authentifiziert außerdem Reverbs HTTP-Events-API
(Events in beliebige Channels publizieren, Verbindungen terminieren).

Daraus folgt:

- **Das Secret frisch erzeugen** (`openssl rand -hex 32`) und niemals einen Wert
  aus `.env.example` übernehmen. `reverb:start` verweigert außerhalb von `local`
  den Start, wenn das Secret leer oder ein in diesem Repository veröffentlichter
  Platzhalter ist (`App\Services\Broadcasting\ReverbConfigGuard`); dieselbe
  Meldung erscheint auf der Health-Seite im Operator-Portal.
- **`REVERB_ALLOWED_ORIGINS`** begrenzt, von welchen Seiten ein Browser eine
  Verbindung öffnen darf. Default ist der Host aus `APP_URL`; `*` akzeptiert jede
  Seite im Internet und ist bewusst kein Default mehr.
- `REVERB_APP_KEY` ist öffentlich (steht im Browser-Bundle) und braucht keine
  Geheimhaltung, aber einen instanzspezifischen Wert.

Fachlich wird ausschließlich der private `operator`-Channel genutzt; die
Channel-Auth in `routes/channels.php` erlaubt dort nur Nutzer der
Operator-Organisation (`is_operator`). Das schützt den HTTP-Auth-Pfad — der
Transport-Pfad hängt am Secret.

### Upgrade einer bestehenden Installation

Läuft die Instanz bereits mit `BROADCAST_CONNECTION=reverb` und dem Secret aus
`.env.example`, startet der `reverb`-Container nach dem Update nicht mehr
(Restart-Loop mit der Begründung im Log). Das ist beabsichtigt: Das Secret ist
öffentlich bekannt. Behebung in einem Schritt — neues Secret erzeugen, in der
`.env` **beider** Container (`app` und `reverb`) setzen, beide neu starten.
Instanzen ohne `BROADCAST_CONNECTION` (der Auslieferungszustand von
`docker/.env.example`) sind nicht betroffen.

## Broadcast-Events

| Event-Klasse | Broadcast-Name |
| --- | --- |
| `PackageSynced` | `package.synced` |
| `PackageSyncFailed` | `package.sync_failed` |

## Lokale Entwicklung (DDEV)

Für Live-Updates in der lokalen Umgebung den Reverb-Server in einem separaten
Terminal starten:

```sh
ddev exec php artisan reverb:start
```

In der lokalen `.env` gilt `REVERB_HOST=localhost` und `REVERB_SCHEME=http`
(der Client verbindet dann über `ws://`). Ohne laufenden Reverb-Server bleiben
die Live-Updates aus, die Anwendung funktioniert ansonsten normal.
