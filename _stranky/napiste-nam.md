---
title: Napíšte nám
sekcia: Kontakt
poradie: 1
perex: Pripomienka, otázka alebo žiadosť? Napíšte nám – ozveme sa vám čo najskôr.
klucove_slova: formulár, pripomienka, podnet, sťažnosť, otázka, e-mail
---
<form class="msg-form" data-mailform="{{ site.data.obec.email }}">
  <div class="f2">
    <label>Meno a priezvisko *<input name="meno" required autocomplete="name"></label>
    <label>Telefón<input name="telefon" type="tel" autocomplete="tel"></label>
  </div>
  <label>Adresa (ulica, obec)<input name="adresa" autocomplete="street-address"></label>
  <label>Predmet *
    <select name="predmet" required>
      <option>Otázka na obecný úrad</option><option>Podnet – poškodená cesta, osvetlenie, čierna skládka</option><option>Dane a poplatky</option><option>Matrika a evidencia obyvateľov</option><option>Stavebný úrad</option><option>Pripomienka k webu</option><option>Iné</option>
    </select>
  </label>
  <label>Správa *<textarea name="sprava" rows="7" required></textarea></label>
  <p class="muted" style="font-size:.92rem">Po kliknutí sa otvorí váš e-mailový program s pripraveným listom na adresu <a href="mailto:{{ site.data.obec.email }}">{{ site.data.obec.email }}</a>. Žiadne údaje neukladáme na webe. <a href="../ochrana-osobnych-udajov/">Ochrana osobných údajov</a></p>
  <button class="btn" type="submit">Pripraviť e-mail</button>
  <p class="f-err" role="alert" hidden>Vyplňte, prosím, meno, predmet a správu.</p>
</form>

## Iné spôsoby

- **Telefonicky:** [{{ site.data.obec.telefon }}](tel:{{ site.data.obec.telefon | remove: ' ' }}) v úradných hodinách
- **Elektronicky so zaručeným podpisom:** cez [slovensko.sk](https://www.slovensko.sk) – schránka Obce Nemecká
- **Osobne alebo poštou:** {{ site.data.obec.adresa }}
- **Poštová schránka** pri vchodových dverách obecného úradu (aj mimo úradných hodín)
