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

## Brokers, robo-advisors and fintechs
Mostly referral codes and welcome promotions that run in waves (XTB's free shares cap at a number of participants). The brokers' own
sites mostly refuse automated access, so expect aggregator-only entries; their terms PDFs, where search finds them, are better.

| Provider | Start here | Terms of promotions |
|---|---|---|
| XTB | https://www.xtb.com/cz/help-center/promo-akce-15/akcie-zdarma-s-referencnim-kodem | PDFs on akcie.xtb.com (robots-blocked; finex.cz quotes them) |
| Trading 212 | https://www.trading212.com/cs | https://www.trading212.com/en/Invite-a-Friend-Terms |
| eToro | https://www.etoro.com/cs-cz/ | eToro promotion terms (search "eToro bonus podmínky") |
| Patria | https://finance.patria.cz | PDFs on https://cdn.patria.cz (search "cdn.patria.cz pravidla") |
| Portu | https://www.portu.cz | https://www.portu.cz/documents/ |
| Fondee | https://www.fondee.cz | Fondee referral terms |
| Saxo Bank | https://www.home.saxo/cs-cz/accounts/referrals | PDF linked from that page |
| Anycoin | https://www.anycoin.cz | – |
| Coinbase | https://help.coinbase.com/en/coinbase/getting-started/getting-started-with-coinbase/new-customer-incentive | – |
| Wise | https://wise.com/cz/ | https://wise.com/help/articles/2487043/how-does-the-free-transfer-invite-program-work |
| Revolut (beyond referrals) | https://www.revolut.com/cs-CZ/legal/ | promotion terms on cdn.revolut.com (search only) |

Leads: https://www.finhacker.cz, https://finex.cz (both carry affiliate codes: record the offer, not their codes), https://zpravy.kurzy.cz.

## Access notes (2026-12-07)
- unicreditbank.cz, moneta.cz, partnersbanka.cz, penize.cz: refuse plain fetches (403). Use web search, or their terms PDFs where those load.
- rb.cz, csas.cz, airbank.cz: pages render with JavaScript. Use a headless browser (Playwright is installed) or the terms PDFs.
- csob.cz, kb.cz, mbank.cz: render fine in a headless browser.
- xtb.com, trading212.com, portu.cz, fondee.cz, anycoin.cz: unreachable from the run's environment; xtb.com help pages and Revolut help pages also fail through web fetch.
- Hosts outside the environment's allowlist (e.g. banky.cz, arecenze.cz, burinka.cz, cdn.revolut.com) can only be reached through web search.
- Curl from the container is refused by the proxy for fio.cz, csob.cz, creditas.cz, maxbanka.eu, jtbank.cz, oberbank.cz, partnersbanka.cz (2026-12-07); WebFetch reads csob.cz, kb.cz, fio.cz and the maxbanka.eu and partnersbanka.cz PDFs.
- https://www.mesec.cz/clanky/sporeni-v-<month>-<year>/ lists every bank's savings and deposit rates each month: the quickest lead for the smaller banks.

## Access notes (2026-12-28)
- csob.cz times out in the headless browser and returns 500 to curl; WebFetch loads it and saves its PDFs, which `pdftotext` reads. Short links: csob.cz/ucet3500, /2500cp.
- Rate notices that load with curl: airbank.cz/file-download/prehled-urokovych-sazeb, mbank.cz `urokovy_listek_aktualni.pdf`, rb.cz `ul-depozita-fo.pdf`, fio.cz `urokove_sazby_FO.pdf`, csas.cz `RR_SK.MRK..xml,pdf_IE`.
- rb.cz promotion terms are linked from https://www.rb.cz/podpora/podminky-akci (loads in the headless browser).
- Gone (404): csob.cz/lide/akce, kb.cz/cs/akce, csas.cz/cs/pravidla-akci, airbank.cz/akce, mbank.cz/akce.
- Now allowed: cdn.patria.cz, finance.patria.cz, www.rsts.cz, www.home.saxo, www.maxbanka.eu, zpravy.kurzy.cz, www.arecenze.cz.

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
investment platforms of the banks above and of the brokers and fintechs (bonuses for opening or investing, free shares, fee-free periods).
