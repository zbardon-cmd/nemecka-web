---
title: Novinky spod Hradiska
sekcia: Obec
poradie: 14
perex: Obecné noviny vychádzajú od roku 2007, štyrikrát do roka. Všetkých 71 čísel na čítanie online.
klucove_slova: "noviny, obecné noviny, Novinky spod Hradiska, spravodaj, časopis, archív, PDF"
---
{% assign posledne = site.data.noviny | first %}
<a class="noviny-hero" href="{{ posledne.subor | relative_url }}">
  <span class="lbl">Najnovšie číslo</span>
  <strong>Novinky spod Hradiska {{ posledne.rok }} {{ posledne.cislo }}</strong>
  <span>{{ posledne.mesiac }} {{ posledne.rok }} · čítať PDF →</span>
</a>

Obecné noviny vydáva Obec Nemecká, Hronská 37. Sú zapísané v zozname periodickej tlače Ministerstva kultúry SR pod číslom **EV 5356/16**, ISSN **2453-7977**. Vychádzajú spravidla na jar, v lete, na jeseň a pred Vianocami.

Máte tip na článok, pozvánku alebo fotku? Pošlite ju na [ou@nemecka.info](mailto:ou@nemecka.info?subject=Novinky%20spod%20Hradiska).

## Archív čísel

{% assign roky = site.data.noviny | group_by: "rok" %}
<div class="noviny-archiv">
{% for r in roky %}
  <div class="noviny-rok"><strong>{{ r.name }}</strong>
  {% assign cisla = r.items | sort: "cislo" %}{% for n in cisla %}<a href="{{ n.subor | relative_url }}" title="Novinky spod Hradiska {{ n.rok }} {{ n.cislo }}">{{ n.cislo | remove: "č. " }}</a>{% endfor %}
  </div>
{% endfor %}
</div>

- [Štatút obecných novín Novinky spod Hradiska (od 1. 5. 2025, PDF)](https://www.nemecka.info/e_download.php?file=/data/editor/60sk_1.pdf)
