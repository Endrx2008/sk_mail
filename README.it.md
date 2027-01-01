# sk_mail: SKAI per Thunderbird

Un componente aggiuntivo di Thunderbird per [Skorpion OS](https://github.com/Endrx2008/skorpion_os):
**SKAI** in una barra laterale a destra, per la posta e per il calendario. *English: [README.md](README.md).*

## Versioni in Skorpion OS

Skorpion OS include questo componente aggiuntivo, ma ogni ISO contiene la versione pronta nel momento in cui è stata creata,
quindi quella di questo repository può essere più recente. Gli aggiornamenti arrivano in Skorpion OS con
la versione successiva; puoi anche installare tu l'ultima release in qualsiasi momento, come spiegato
qui sotto.

## Installazione

Scarica `sk-mail_<versione>_all.deb` dall'[ultima release](https://github.com/Endrx2008/sk_mail/releases/latest), poi:

```sh
sudo apt install ./sk-mail_*_all.deb
```

Thunderbird trova il componente al prossimo avvio, per ogni utente. Altrove, scarica `skai-thunderbird.xpi` dall'[ultima release](https://github.com/Endrx2008/sk_mail/releases/latest),
poi in Thunderbird apri **Componenti aggiuntivi e temi → icona a ingranaggio → Installa componente
aggiuntivo da file** e selezionalo. Serve Thunderbird 128 o successivo.

## Cosa fa

- **Posta:** *Chat* sul messaggio aperto, *Summary* (riassunto in poche frasi), *Reply*: una bozza
  modificabile e **Use this reply** per aprirla in una finestra di scrittura.
- **Calendario:** una chat che aggiunge, sposta ed elimina eventi; ogni eliminazione chiede prima conferma.
- Il pulsante **SKAI** nella barra degli strumenti mostra o nasconde la barra laterale; la scelta viene ricordata.

L'interfaccia del componente è in inglese.

## SKAI

Il componente parla con il motore di SKAI (`http://localhost:11434`). Il modello si sceglie in SKAI Manager (il
componente vi compare come "SKAI for Thunderbird"); senza una scelta, usa il modello di chat installato con più
parametri. Se l'AI è spenta in SKAI Manager, compare il messaggio "AI unavailable". L'ingranaggio nella barra
laterale apre le impostazioni: un altro indirizzo del motore e il modello in uso adesso. Se il motore è spento, il
modello manca o una risposta impiega più di 10 minuti, un messaggio spiega cosa è successo.

Se SKAI_ Memory è installata (arriva con il pacchetto [`sk-notes`](https://github.com/Endrx2008/sk_notes);
poi `sudo usermod -aG skai <utente>`), quello che sanno le altre app SKAI viene aggiunto al prompt e ogni
scambio viene registrato nelle note del componente (`plugins/sk_mail`). Senza, non cambia nulla.

## Compilazione

```sh
python3 tools/build_xpi.py          # → dist/skai-thunderbird.xpi
sh tools/build_deb.sh               # → dist/sk-mail_<versione>_all.deb
```

`xpi/lib/skai_memory.js` è generato da `skai_memory/skai_memory.js` di sk_notes:
`python3 tools/make_memory_lib.py <percorso di skai_memory.js>`. Non modificarlo a mano.

## Licenza

GPL-3.0-or-later, vedi [LICENSE](LICENSE). © 2026 Enrico Miot (EndrX), fondatore e manutentore di Skorpion OS.
