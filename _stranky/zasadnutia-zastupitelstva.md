---
title: Zasadnutia zastupiteľstva
sekcia: Samospráva
poradie: 5
perex: Uznesenia a zápisnice zo všetkých zasadnutí od roku 2014 – prehľadne podľa dátumu.
klucove_slova: "uznesenia, zápisnice, zasadnutie, obecné zastupiteľstvo, OZ, rokovanie, hlasovanie"
---
Zasadnutia obecného zastupiteľstva sú **verejné**. Pozvánku s programom nájdete vopred na [úradnej tabuli](../uradna-tabula/). Ku každému zasadnutiu tu je **uznesenie** (čo poslanci schválili) a **zápisnica** (priebeh rokovania a hlasovanie).

{% assign zu = site.dokumenty | where: "typ", "Uznesenie" %}{% assign zz = site.dokumenty | where: "typ", "Zápisnica" %}{% assign zas = zu | concat: zz | group_by: "datum" | sort: "name" | reverse %}
{% assign rok = "" %}
{% for z in zas %}{% assign y = z.name | slice: 0, 4 %}{% if y != rok %}{% unless forloop.first %}</div>{% endunless %}<h2 class="zas-rok" id="r{{ y }}">{{ y }}</h2><div class="zas">{% assign rok = y %}{% endif %}
{% assign uz = z.items | where: "typ", "Uznesenie" %}{% assign zp = z.items | where: "typ", "Zápisnica" %}{% assign ust = z.items | map: "title" | join: " " %}
<div class="zas-item"><strong>{{ z.items[0].datum | date: "%-d. %-m." }}{% if ust contains "ustanovuj" %}<small>ustanovujúce</small>{% endif %}</strong>{% for u in uz %}<a href="{{ u.subor }}" title="{{ u.title }}">Uznesenia{% if forloop.index > 1 %} {{ forloop.index }}{% endif %}</a>{% endfor %}{% for u in zp %}<a href="{{ u.subor }}" title="{{ u.title }}">Zápisnica{% if forloop.index > 1 %} {{ forloop.index }}{% endif %}</a>{% endfor %}</div>
{% endfor %}</div>

Rokovanie upravuje [rokovací poriadok (PDF)](https://www.nemecka.info/e_download.php?file=data/editor/10sk_2.pdf). Všetky dokumenty nájdete aj v časti [Dokumenty](../dokumenty/#Uznesenie).
