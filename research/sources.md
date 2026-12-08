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

The paths above are starting points: banks move pages. When one is gone, search instead, and fix the link here.

Also seen and worth covering: VÚB banka, CREDITAS, Trinity Bank, Raiffeisen stavební spořitelna, Buřinka, Modrá pyramida, ČSOB Stavební spořitelna.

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
