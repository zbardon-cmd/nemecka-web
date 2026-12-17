# Obec Nemecká – návrh nového webu (demo)

Neoficiálny návrh. Statický web (Jekyll, GitHub Pages) s editorom obsahu [Pages CMS](https://pagescms.org).

- Obsah: `_posts` (aktuality), `_tabula` (úradná tabuľa), `_podujatia`, `_data/obec.yml`, `_data/odpad.yml`
- Súbory a obrázky: `uploads/`
- Nastavenie editora: `.pages.yml`

## Režim úprav (pre pracovníkov úradu)

- Na stránke `/sprava/` (odkaz „Správa webu“ v pätičke) si pracovník zapne režim úprav. Platí len v jeho prehliadači.
- V režime úprav sa na webe zobrazia tlačidlá **Upraviť** / **Pridať** a lišta s rýchlym pridávaním. Vedú priamo na správny formulár v Pages CMS.
- Adresa editora je v `_config.yml` (`cms:`). Tlačidlá generuje `_includes/cms.html`.
- Kategórie aktualít (`_kategorie`, s farbou a poradím) a typy dokumentov (`_typy_dokumentov`) sú bežný obsah v editore. Pole „Kategória“ / „Typ“ si ich načíta automaticky.
- Hlavné menu sa dá upraviť v editore (`_data/menu.yml`).
