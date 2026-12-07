# Sources

The weekly run checks every bank below, in every category, and then the aggregators for anything the banks' own pages missed.
Prefer the bank's own pages and its terms PDFs ("pravidla akce", "podmínky akce"). Aggregators find leads and confirm nothing.

## Banks
| Bank | Start here | Terms of promotions |
|---|---|---|
| Česká spořitelna | https://www.csas.cz/cs/osobni-finance | https://www.csas.cz/cs/pravidla-akci |
| ČSOB | https://www.csob.cz/lide | https://www.csob.cz/lide/akce |
| Komerční banka | https://www.kb.cz/cs/obcane | https://www.kb.cz/cs/akce |
| Raiffeisenbank | https://www.rb.cz/osobni | https://www.rb.cz/attachments/pi/pravidla-reklamni-akce/ (PDFs, search "pravidla reklamní akce rb.cz") |
| MONETA Money Bank | https://www.moneta.cz/osobni-finance | https://www.moneta.cz/akce |
| Air Bank | https://www.airbank.cz | https://www.airbank.cz/akce/ |
| mBank | https://www.mbank.cz | https://www.mbank.cz/akce/ |
| Fio banka | https://www.fio.cz | https://www.fio.cz/o-nas/akce |
| UniCredit Bank | https://www.unicreditbank.cz/cs/obcane.html | https://www.unicreditbank.cz/cs/obcane/akce.html |
| Partners Banka | https://www.partnersbanka.cz | https://www.partnersbanka.cz/akce |
| Revolut | https://www.revolut.com/cs-CZ/ | https://www.revolut.com/cs-CZ/legal/ |
| Banka CREDITAS (incl. former Max banka) | https://www.creditas.cz | https://www.maxbanka.eu/urokove-sazby (CREDITAS rules PDFs are hosted on maxbanka.eu/files/) |
| J&T Banka | https://www.jtbank.cz | none published; check rate notices and mesec.cz monthly overviews |
| Oberbank | https://www.oberbank.cz | none published; TOP Jistota term deposits change through rate notices |
| Modrá pyramida | https://www.kb.cz/cs/obcane/sporeni/stavebni-sporeni | PDFs linked from that page ("Podmínky marketingové akce … kód NNN") |
| ČSOB Stavební spořitelna | https://www.csob.cz/lide/sporeni/stavebni-sporeni | https://www.csob.cz/documents/d/csobss/ (e.g. pravidla-akce-6x-az-1000-a-2000-za-vklad, pravidla-akce-aktivni-klient-stavebko) |

The paths above are starting points: banks move pages. When one is gone, search instead, and fix the link here.

Also seen and worth covering: VÚB banka, Trinity Bank, Raiffeisen stavební spořitelna, Buřinka.

Max banka merged into Banka CREDITAS on 1 Oct 2024 and now runs as "CREDITAS, Divize Max": record its offers under CREDITAS.
J&T Banka and Oberbank had no promotions on 2026-12-07, only standard savings and term-deposit rates (J&T needs 1 000 000 Kč from new clients);
check them each run for new-money or bonus rates.

## Access notes (2026-12-07)
- unicreditbank.cz, moneta.cz, partnersbanka.cz, penize.cz: refuse plain fetches (403). Use web search, or their terms PDFs where those load.
- rb.cz, csas.cz, airbank.cz: pages render with JavaScript. Use a headless browser (Playwright is installed) or the terms PDFs.
- csob.cz, kb.cz, mbank.cz: render fine in a headless browser.
- Hosts outside the environment's allowlist (e.g. banky.cz, arecenze.cz, burinka.cz, cdn.revolut.com) can only be reached through web search.
- Curl from the container is refused by the proxy for fio.cz, csob.cz, creditas.cz, maxbanka.eu, jtbank.cz, oberbank.cz, partnersbanka.cz (2026-12-07); WebFetch reads csob.cz, kb.cz, fio.cz and the maxbanka.eu and partnersbanka.cz PDFs.
- https://www.mesec.cz/clanky/sporeni-v-<month>-<year>/ lists every bank's savings and deposit rates each month: the quickest lead for the smaller banks.

## Aggregators and news (leads only)
- https://www.mesec.cz/n/akcni-nabidky/
- https://www.penize.cz
- https://www.finparada.cz
- https://www.top.cz/prehled-bank-kde-ziskate-odmenu-za-zalozeni-uctu
- https://www.skrblik.cz
- https://www.finance.cz
- https://finex.cz
- https://www.banky.cz
- https://www.arecenze.cz (savings rates)

## Categories
current accounts (welcome bonuses, fee waivers), savings accounts and term deposits (bonus rates and their conditions),
credit cards (welcome bonuses, cashback), referral bonuses ("doporuč přítele"), building savings (state support plus bank bonuses),
investment platforms of the banks above (bonuses for opening or investing).
