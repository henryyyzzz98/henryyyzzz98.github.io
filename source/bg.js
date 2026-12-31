// ===================== Board Game Island (a season-long championship format, switched on in the Season Planner) =====================
// The rules are the user's own file (version 1.0.0) with his answers to the open points. No championship points for the drivers: after
// every Grand Prix the first four race two Position Matches for better dice, then every driver rolls and moves along a board. The first
// to reach the Finish Line is World Champion, the next ones take second, third and so on. The constructors score the points of the
// season for the places of their drivers on the board after every round.
//
// G.bgi: the season { year, salt, seed, sp: the board, one letter for every space (null until round 1 opens), n: rounds, pool: driver ids in the
//   order they joined, pos: space (0: the start), at: the round he came to it, mw: Position Matches won, fin: who has reached the Finish
//   Line, best first, full: the drivers of round 1, cr: who crashed in the last round, cp: points of the constructors, dp: "team|driver" →
//   points, line: driver → team at the latest weekend, tm: the last team of everybody, phase: idle, lucky, match, move, duel, gaunt or over,
//   cur: the round being played, done: rounds played, hist, ev: what happened }
// G.bgi.cur: { round, before, ord: the drivers on the board in the order of the Grand Prix, crash, top: the first four, off: [[id, why]…] of
//   them who can't race a match, el: who rolls for their places, last: drivers with a crash are among them, lucky: [[[id, roll]…]…], slots,
//   m: the matches { k, a, b, w, l, gap }, mi, q: [{ id, pos, out, tag, dice, done, b: what happened in his turn, step by step }], qi,
//   du: the duel { k: d or g, a, ids: his rivals or null, ai, win, gap }, dus }
// WK.bg: the weekend · race.bg: the race or a match
// the pictures of the spaces (the user's own). The arrows (af forward, ab back) are cut out of them, so they can point along the way
const BG_IMG = {
  n: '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',
  p4: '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',
  p5: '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',
  p6: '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',
  m4: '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',
  g3: 'UklGRnQOAABXRUJQVlA4IGgOAADQMACdASqAAIAAPj0aikMiIaEUyUdIIAPEsrJK0Jvm6+GI+h+qv8r68erf6Dyt+FfUexAUCYo8q7RrPmu96VNxg3ZeBWxB0B/HvcnkVxKe7P+J62/7XwT4BHiL0xYNa7C/Z1hlgP0r2Bf0b6NOiT6z9hT9gPTU6opy5oxgdJWaDqO8frn+nZX1JNcU8iCbpiW36NHTo2D5/b/UTXXWVypHI3r4jHM2DEaHDAK5kB1nCaFRe6HX4x3O5nn+EofbqGQGFwILKPyx4ovMdeeD3x8dExxSDRY8w4jLE7vyBcnrexdTkUSeBPzdihv5NiVm3IbTaf1B0uuiRgir3surS61NJ+erQnPUu2wNnTNrWd7kr362nbRtvORzkX2kAWyAOOoecXqUhS8jJ2BgRIO+Odx0YJbLMhQpZPRnuhxuwPGXlaeHMceKmjLxc44ihiROOgEVPOgUaw8xta9FNNngp73rdT7MlPHyI9xpCKIDZi3fq0pKL6ldMm/Ww1JRpR0NGTOSD6rAtMU7K8ewL+/1YQAA/mk1yHgXHB4Ci4DitFWXAhAsBf2zbifKoLrPZJa2G4PMKvv/52D/6Y/9MeyX+6Psj9bSMUmEFt2AAhHFkrtjRLmY6FLNXB50Kv1sev5hKTH8u9NJXHw3cD/gWc/kveWOQWbbH7d3lDnJfOlKkZb15xLo65HpijfcHWNCr+NafQbbXzNLX94AM5nuBcMkwjyKn5Juh+gpq6FXTPdq4XtFJQ4yhNP/7qYIWrwyb9eYvDjuTAysoCQKf4DoYH8Cp/a8/4FbDhSRxL3ZAthvqB4b42TFgajJ02j+1R3IW6DPckVFUcslI3ce2nU6cLTzBZNtJr9K4AG99Od/aGo0rSDBKRxim5sVRObp4uPBn/qwEC5tVohC5oMBwZx8uwuVYsBLwFxEz2oOptwZVa62buwyPheJZgljUNly+5nP+W+REn0LlPL+km3p0FsNi/Kt6auLAMEYLZuTX1KMwdvL5m8uzRJ359Kmq7NqyeQe/kIIg9gRc5wFu+ZpXfWecUOG+xXl+s42kjrP9tyilaoOXUyZacmkdCMQTniWPPSo1oKfhdRFQesgN35I/26YRWHlf78xXv8Vf/2NsuTnWd8UbhS2f4c7g/ZE87vSWNkPBktzV17hZ4fjdQxhLb0/n+7lXnXo+23ZZGVf5Fj8BjCPH9Itujb/YiYTG6BoQ4MUDwd+aACSAikkXBcsJJUs/JpSXjiPkICoWKkC6Zrs6u+fskv/5Vc2SnAXE9uAJElv1LsPyl/WJR6wZmo17K3qhxqd28x1CF1+bvucnPppoPI1tdOAAL9NhzdLe8/69UtDWU4TP6crltanFm9EZF6mr6km7MQv2plBMyw3ELGYG1RbZ8Vz/tUtyX/5ivvAwx5aFHkbM/76RGOhG66+zDc1qToi1PJ3OhhhQYd1ogItBjJN3Pw0V+bJwfeYyDHIDcgjqt12dCViHuQ7hzog4NEivfT/W2Q4sMcxj6SJGtofP29oBcJ1qVskUac7hHkLuuPFDqgjR0L3kGrElOBE3ruFS3vfFpTIs17JcpQer/2paz3k3MViujF8rN8vbV/+Wdzcuc8xuYrUjHVEj4PUs1sUXJyH1uvwsuuRg4pqc97xhqxNZJrSt9hbmRlUbork+Ph/UQ5fZn2lTRs5W50hB6w/HaodpKK/LOv+t0DhzE7EVPteegjV4Dv9J271/UoAhkD9hXcFd55B45v5Z56TZAQFqDFoP4M8AkVs/nVSynDJg26vWuJNAp2z6Vu+xm6rP3H2WVCAZmoO6bqvj2To5wJ/YEvIGCEuCVFunlmI2uaiHKSdV+X47e5s2/fLTjFIMbVZdbd4UEv+r7SuFJ9XX4c+oaN07RYbB3mpCvW9t8OIx0uSfiA6DQBNjQH/BKnQIVLEfuA9pky7+JF+tnag8QES66dbr1RfcmMUKEGgl9V3ywF7FuuOrJGJ1l2yCAAgWTURppWMej9uawnaCoF13YxpreY+7/P34FMmD9YcJjD7gk3D08TRo9weOgZ8WDEFXrt4v7Eo5JlXnHwUmq/O0+xhxwHhYD65ZoWOA0OOkWvUVBuj/XOA2D8v8Lua9oQk9nL7Shu6PDAadHWUh5Vj8dA/RhmR9DTcs3JjX2616EJz5XH3WG6v3K50AthoLXf2CXkR/OWmPrXLxZBqX9EsUYUhSZqFuLDRe12VuzSN0dS28LNcSIoYHRzVf+KTewyt4uk/1EZhp8QFaLU+UK7I+f8WUJQRO7iTGuN0ggy6BsJO+Fv+D7BeYQzTUiISkvfGOPObHA65YyDA7itXc61ZQ9ogj3qyRLLJsQDtiJks1N5qx7Bx4MqGSLMDHDMshnctBJfkIonCX1WaeLgIQS/ycnXi3J/tbYONOiYjhH3kVrBCvhgq2UZnEd/wGQmT2e/Qfre7UadxAXsRhO2nMvoEwmIe2UsIXWeaN0OkCubahMth/9HrA10kbaXda33fj/9LysP0IKrU4fVc1n2fK3GP0dEgHmAsSKeSsoM0EmYg4+/bA9AWKTLj6xndik14WkSdSM4Yg+/3cTeXIzHinn8/mJKaa7BXMUzwoeVJ+0yaU4u7s37iAQxUohJ9k/0F80UIDqm9JjOwDPHSsAb2br3LzUyjn6mK0SPWqfdkYWTE0DAIQZvvvUCtNDjgKJf2G5XCeSNRHWuUWl8iRicGVAqp2mfMrEUjpsnQaN8OcLxjdyxS7hEdv4u6VzcY9eE4d7V7jkEhyTc/CrgH5JNqsJob123bBcuahnOl5UmcfWpMr4cqlErbxQwjtRhbLiSuY6t4Jrw2Efr9/7efWsKWPmDW/ebUwMJkExZSSpul0f3A3/PLt9SMvzOQ4imTTDt0F2e0l/AS+AT6JhWYotl8722eYSAxUDyway3zs7ewrX9sK1gBW5Ve/4IYEaJ3ZBz/9RiGOOY53MM56s7hg1TPZWrsiNYS9MR0kzbVzBmERF83RfkDHs4GH53XXq5tlUpmvk8f2+fcPUX7+uueT+YLvClmf94JHii3y159rAeoRFdI1pssMpA4pTmA2NRITOEUzMhfNL0YU4PpaSxBjSfUdk6K+POwWySb2KGFy91GLbH9EErKlw3EGMDvHu0fEgWZwDXyVLdgOWSNt9APepUDCE2UcXcCZQ5WOEM9pEx4aJtQbKGaczyA5PtXFub6JtzzHUdPfF450E6+O2TVDi/wMKPdlj+CrXlk0HkvcNBDyc2Cw85jMIVRSndSEjuP/wpNdcDCgg8SaokGepRBHzskG3eA2qFIsAWe9v8/VB0niOt6s45lAQ0T7YP/OhEr7lBDdmvbZ80autvltHHONOwIcg6pD7vhIorE8ApYBlsQKg1Lu9WcpgrAzJWCYjsOZQpLrRfd4TxDKaH7JQcSuvg0g9g9nv2sLzCDNttut/tm6BOWq/lcugduWlnYlDS8njHV1qIIIJBPqpAIVn6F1N/WEaTghkPTAfLFn7Opn/SztnbxqAV6+42qDkAc+i67NsTR3p9w+1BblTzAEi2MhWDQUQooZp1+Cl4pvOKt+qXGJBGS97ctDnQf1opLh/sK1fJrlspuCo8uVYebN5IgS8URPwRagp79nDzqlbE5L3vcPUrc9Gt8TMiMgAwLSrY6b76mAYnJ6BCvEfjel2bxSzzahF31seZy8U2TplQmFvxQt+psvdQqgMHO+xNX963BMik1gmU+ZEV3k6cgXzkZUAfCwA/YdDmhhWySs8STeBNcdu7SP5P8ajdEonNWa70kCbLpsgmQjw1eW6A3A5SMENyhytZco1o3Gk1jSPv/syVQA5RBs68YMJQJKSKp1nz9pv0ON2+jX2lm73zJWOKnJc/hG9WZ7Z9WMQg8tUi56FZvbh6IiEafRkok9gSoeebQXXu2HIUR6cQVhzyUc0tpq6BKyHXWTYfBOtm6Hl6BRf47GsFRSUI4Q0Vjv2NSwjLwv9Z5VpkdgfgMTMa1P7R/nDkXPogf6TOMcxkMoTN38FIi6YFur9xy84QSD3iHb5rAkaMIrHlUS3J+RDa8u4ZhD0L/NFLSHa+/lqhfPhEsij+Js8uMsmegQcbBShNmXCvgg/c2NKq1wZkc4uGbeiEJKBVH19Zk8XbpZymQa7mT2EsXxv67Ho9z7KtSAzgyz+9fldtmDPTeYYmounowLUahTN5yvzwAYk/PJc8mEgJCikMtiZ8amef03/WaOgYRuKNpT2U+8hTogljw5/SBQj7HcPXagbWGikKJHgGAwtUM8+trXFGFfxGEc5hav0ha9SAyrmPttT6ExNG6xGVbhothpS5yIHF/lUx0qhH6cPmfdoYVCr8q7tGI60Op2rLwixLSBCG5zgMhb59P9M+agRngklb3E7QugAjOgCZUjcNIVeSDQVOBI2X1J0lhTbDW/AFkxUMwoh0l/HDIDpOIcL5IEqR8r31fM7uuLmM1bQPbon7RobzhNI9cByk6+0or/N/GmLgvr6muprN12T9+ChTX6lZVw8iDrxYptMJJ1G7JrRCDjz6wJH9AddwVk0czV5gG+1A1Nbb/ZSSutznKRHTBe5FFLemqYOZDP4YiMQfCwXEcl0iulZdfZZTLMQeO8iRZ7hSpD8syRGLKBeVnb97ge6ZLgbrhRso/0QAFAMEIbzC9EBv1vhyKbI+fXAMg/fu7VCJ8sP/8s+HmhPKTF9F0OzWneVB7dkCAo8l7InK1gsio2WKavN8xVA+1uZ9e57mp6XKWOqnB0J0rwgnY0A7pWGoU9BAt/8KWursyY3W+cRTemf+zq1q708HAdA246nGR/2J7/tIWRpxRjqtAOztQa4HXpB+9pgwzRlDt2cZT2Rn6fA/G2AAyjzDDlUywzPRw0qUjEiRhac4kaYZDR6sYT7lUNVuCfuaCfQmKkkyLJOsbFKiO8hOlksH+BxzqunBv003PigAA',
  d1: 'UklGRlQOAABXRUJQVlA4IEgOAABwMQCdASqAAIAAPj0aikOiIaETCV9gIAPEsq/33PxW6+GI+B+unXJ1D/a+VHwiPm+d15AexpSAH9gROWHoG2LBIBL2XPTluBmZttNtSn2/5gcmyJ33R/svW12n8Aj2P/q9/pm99RH22+5ebX915xdyZ43fjAUAP57/oP+t6tmjF669hP9bGO4A6bwywEGIitD4U3IsbhTHich4I6m2ZZu4Cx5i/yRgBhD8zm9PO3z0lGTKQy2DCjc+FXhdhHki8z7Q9UCeUFaRT1uh6ZdxXZFhi4qRe8M2Ublp1fm7ICGMz8utlbEX5PejfbJY074rLrNdgl88ySPba75SMRewzXC9PKGfq8ApPLsd7tYZYEOoDyUqDBMC+Kv93LVvCs0KeVfLzbnpvlyNUy+HPsgJXi2bwvvIRtqI7tfn8ANpPBJVFNSXd7Tz/7SO5FZXK1FO/rnm+fNpNuZuRrDN+FlsVbySJhUK2t0y1BZZes/1D48lTcV8C+vfAWyuZlUcuNO/19eCK8b2GMcQh137aqEjL8SerCjCdgD+0m3CYYar8Lp5jyP05G1+k3WaCzRBnjg3Qq6X/+Xz/70f96PO7/OL1H+mvg/dleWpYytxGPQepxU/40YT5MraIt1gsBT2UqCsnP3u50NfyyPpWL/XIwNpiujk7E369vyTDD3sc7K2WQ/SGtroS8vT2Z6k4vZqTVlP+vW+BWZhh6N+3OkXfGwgLdFXVUJPttCfZjYFitkMErrGqDj2lSAln9BRg4Uaivem1TP6NSfElUxvpg+eI+vW0sf2uurJ70PDLca4g1QmCYxOB77pd4aHHePMoCg/ZLgj2uQdrmTuA9HQGoRTnzx5z1EcaekaSIY7rKwFIjcW9x93hZDeb1ht7OX2vhcNOcG+s6wd+/LQySvIeUXJJ74QOPkAXtw4ookB/N73Z6jAOnN+Daq8hQypvpiYYdRb0Iad3GV2v+FuhguhaFA28CqYzXFFJ87ziANK31lPDhx/AQwXQ9F/jdITBs/rmdwpGDwbtF3r/i9+XmfbrzLFXh5plb62mOj/2DSGUofzH+tSf1b53urmeeYhcNx+S0hOVzkjJNgSDu6uqBNX4jaJup5fWgoI/NSJx7i7KH+N1UVLSy+kNJbZnz5tD8Ner3bBt0QwjuAhfyzb+tWIVz6IIcVh1qQeqleqbvpOCBzcY/7ur3bYHg+52MktsevUI4px6hPh3FFhgKGn6/eiZPJTt/M62DdrDwQ8A7ei1HW94iyRuX1X+xQ7i8SgmaYxGqShe/UHH/yif8+idNRmIg4beBVuw6E9W6UoqDvJt0NTY2zEBxbjxtwu1uCkJmUgx3zpff9ZcEKDY377/QNJ1zz/BJziWf21dMqNVXdY6McEQ3Yg2yH2C461h/fdvG0pGSt12W91R5RwIM3U49DwVclQMa4bKYMbLrtW0wS37fQO/GKd/5CF7z1j2h6kYJ+w8uBeFwp5fuSx3rRDwMjyvD26ipAYPBxcc75yzmVzYCZi7BY8ogBMFj9lDMn7AHtVcIQw0KUFLuprMLcIXJ28yjdO5JNX5qrhKvhIi3R9zrjjY43tfYQZRk8UDpoD2BDqo2hyrjxYxjNfT70G5Ph1opWo8KElepilodeaIIIzFCmvFwHoYvhGgXKU9ZL83IWvCFerUfhD2/j0r+LP80WiZ4njbAk1yOG8rE4CskA12O6LRbM3MjMycUnCuag9QxkS6Zryace3l5mCjTQLo+iSinkE5pcg5oYz5S9s+C4qqtGxHVSWkEdKFVS4ptbdRpotst0LEcNVI4qiyvaNwQz7aJphffSuhzr+Gnlqazvs86vS5iqvEgqadqAVcQx66umW1e4Bli9UXxdODVi9RdTz8zTpyGs6IR+AZT4PDNzvcmOC1+ySziwVsQAkv92Gq67kebFd3tWHLcCdzpZXWGNa1gpANdCpTfgn886r/Q6riOcpKlSVc1OH84yiIhee1w5fdnMn4GFPT8V9gcLDbYTy77e0nI/kt1RnfcnZwG8oqWcTwYnMCeJfcqgUqANslMvJcIv5RKzOO279Rr/c7rX5GMlBUyBAIHzqfY6dLKfPhfK1kBETY+gnli9fKzfc+2ejczMI1JkwEhoZoW7IV+ygsec+BUUqaYdXKGQ3wgqidiAH6QTp9Rpx9yGHff+9Ly5039McbM6Y+EOLmFioS9Y3pYa6CvaH4qdHaPbPyLGto+63LgIU+4xsaO6lb9w73wr9BNcAXF/OoQNvyLOvlYeztz0obFF/sd9VNdWWE8ngtBRXkOD24dlXyGlpqc4Pe3El3bKwz96fLZt39OMbNBZ8cvTUqd578UjLWTD/MK1ruJaVNmFtmWpTo9MNXzyeyYPTXpKlATTs3UyG5VMbKiCLbae1QPCiTe/yQOE4zn7jn3VQuOss73p84zrxVsMDuD9F/CvtdTCRdRbbiVw1ldR7ZfMv+iVtr8GjIaINxt6jE3VvF8+gkGNix2AQuF8lyH03ebOHLXKmR8xh9aLD8RDDHHwlZJ4HPsWzv3SKHmte4WmSV3O1nyqwtwHXj+XaZYI8F2VaNd00ZrnNHnsH0/TBk4bHw9QXJTK/vpkjOwXtoldnBQv7O1k26CGLB1/P/twkzIGilORd7dZL6O5f0o6+gC82aS0tbcU4H4QW/u41ffGyC8KKgVpJAoJE1FC0x8avr8Ar4Kslyh780QGN0wKqi28lIzrXmapmJxR7P1dRWLiQ/S2jknLVnMRJ4/c0jWokVin//6I4l2fukCgj+93i5h5s1p9beY0eRe3uP+5/tQjzfLbIvQ5HpjRskl+TPnDu0r8eP/Lcx0b/vmediVQVp/ovqt4BXRgRkA75YtycpmZQyKU513psH9G/SRoF+38sXE9mftOdBhzEnDNddMnzBszIWU1PwDXrB4gKQo791/PV/545Rhv+aRib2zJs19/QOPOwQ36nCjat//0Ovx2svYy3dZdZsagOceiwjw/MB4TuG7a2zdYfB1j+PIBDloA9WO0/Ihi5NLjDI39eAf8jT3lNA+cou5D//MuV2FIVzEu3Rk3fbg3lm3JKm1swhdW+Z9dVhVxk+SHnLjYxNiRvA7zn3x6grzGsEajzOVdakEC/zbPaVbbLJa8r2yG9nfJ/8vOGrOTlCKiOLNx6ZblyVeCOzOMZdQ8CQd+DCzIbJ39Ob3JjCfxnobYVLDHMxxiQAV/c+TLD45tHp9zOJuY9lO32qq2Lco6bo/ViY3AP/grjrtdhbcFvNC6HFSV0hWAY813cyEL/sR5xZBq7pI48M4hQCYDGZGT+Lu/74PfrlcqmA4y08oif6LcmTCo8r/k+YvcVxK8LXfG7cGJmOebL2jJRPoU5Z2hnG/aCMYF4dWHxkLEvc360UbfQJSeRWq0tqEqLUwiHAy5BpKgvf3kR1ceQif1xeGEWNSS195U6teXGMze//PxOPu3OQhVVC/tt3Lz/U6v70de92T/qTD1IzmNfDnig/8Jp8TuM5mY+NHxN+HTT3ejqW8rr37lOBTHssT1Z5wyk5u6k/Q04QLVy8PUeFUoAOyvzUgYdDCXkbkbOi+/5fUX3C7ECu6c56/i0WpXs/zTaBKG9y5tdqL4d03iEqsq5haZkAphT6BBTDsmRefKDyXME8nTfLtCsGKQLpEOyMQqe2FfFHPWWH8lft2jOtV6w8aaK5Zjxfa/6AWwILLH70YX5usW+F3/oKsN1Ii/2Mo8VsTmLVLX+VbcTzwprDbkzQMeRaxg6h4BE8z5WQcLLoldUvwkQ2DLRvoF2quzCYrNNIn/yk3544GYg5jpjRRu0nHMEk/9nbiWPv3LOzmsuRp35tAzFd/yS8rUb1FIKMEs72oy7xDUW+5Znrne6jAYdiCWRvAvqozORwMvmk1fOGtUfxDmx4PsSC3ZjBZ+CpZ+gbfe1HrNklRWvXRZPSZzkD4uH+mON5wqKH5OwwBfsBKLHCZhwWetSBGOs075DM4cMaQFmXs67HZUpXBs2U2/AdHOMNbb5sw7y0uJY0BKEjrWMXNysRmEnbY6EzwMUcu4+/iGqP0oBBfPP+Pqs3E37r8ke+pu3t/glr2kWAr6SNVyEUMLEkYDC26hmNnwxLiVWcKAg0BVV/X6lznfHlt7nl3fH3z63g2lo1cZTI74BGNa5pGYvTkchXy3c1UOFrDxlzDJSWrRqfHz/c8ZRp4SaHvnZNlT2HE5klgy2L8w2MV5zqbkEYnP7SDdWkqo9gXsdNBEIexsNp2nnyCp1ssvLJUCyK/rKLlENTKmaHfeEfuh8Y3Az/6o3M7goqYK5vn2NOT/Ly9SjtRzi9Fp4jg+G9rnoLUg+JDz4FdM5rmMyHucbEtCXfA/uOkL2IeDhX5/uF9D7bVq9//p0BQiMTataAm9jAePDj+93in9kP3DBr6SPS42iloUz1S7XUTmSbLHrQmZucf/HAcOfp4KjdEgp7QzIL89Xu6LvBy+vRsESD5+SmPLx5AjM7RhPhCNsTi1jhsk2wIxoS/n0qbNRDeWB6q7muvw8T03qEFQSr3/Qq4/BPGyL/7R+YFAhDmm3jKqmCCfjY7hLWlbz7oeUC52zP+A4q0/hXeb4zFunB9+HGVgnoRE7YZIOvSKXUo+6fwN2yhjKaFW+TQSA59gvCHFUQRhcQo9K5ndZDBRC9ITDomiJgacQ/+zvMOqt8q4ETyJmx+30we4KF+qnXCxFG/I6XokQvgr4wEnq3nGz8NCcap0pAgX2xrjN4rLklNh2R9DLeEKH9MEJJCWLjC/OTaW9/6fd1uCFK4VIsyjDcehF6/k0cKkfW9ppS3C0xLoGRjPL34d+oCK1n4NRemwsGpnYgib3ORJDs2uR5ULQb0dMBTBjD+JgNCWSV1M4IRtViFerOOdRiA95ySEAAA==',
  af: 'UklGRpIDAABXRUJQVlA4WAoAAAAQAAAAPwAAPwAAQUxQSIsBAAABkLNt2zFH75+IbdtOdscz33yxbbXLiv/DpW2jsm07dnIvv3ne5+1SRcQEiGXOiWnZiUqZRsax1aFQ3UUAOFuvjIZ/nzEpUvPiP7jeoIT9KgzuL1Kg5BIM78pnV3kOHl7XmZX/gMcfa1iVgfJQGSMdtKfz2dSA+mgFE9dbMhy0s8iFzD3FDIonpeCAJq3yIiRfrpBUfQ/Sn7ulmH6C4QWHBA08d7vJdHA91BxE0zzJBpNtLgoHOF+xEtSC9+1yj+xzzHCtwgN9DOwfmw0VPIWCN3MNJF+Bkm8z/5cGNedW/C9FkZPp/xP1wNJfC3MzPBb+USeMetXrVZVV1TWVVcNdQzIGevub6xobm7q7Btstgjg4pGUv3dripDTxt39gUIigz9lKtyVPsIzcQDZVI3hGryJbNDOJoxsvY5KwkWypiUnserIRjUkoHexM/NeQLZqZiJwpqo+RXAL7RmaWAMxNjI3+GBkZG5+c/Pnt09hsry8X4Z9SUGS1aZrbbjI5NU3XdbfDVBbuK5alAwBWUDgg4AEAAJALAJ0BKkAAQAA+MRSIQqIhIRj5zbQgAwSxgFu6DCIParzuQH3q9vNz1QtnK9ve9PfpkqfdH73eyR0NyDrzMtZBwg8y9SNJUhg7U/nt3j0yaHCeGc2trVsRB1DQw64KlMtIaR6AAP7xuQ/+cS9q9bdVv/yDCxVoUjWQ/wSma8l1jUVbhkv5ADXtxPpjUg4dn6pELNkPm5dRtGZa2gJjDEFcZ9xx/ftKpZbjkVOnUmD6tr30BZu6sAhCpiAYAtAdtad11JkXODbXC3kbOsTLI3Gg0B85rHkq8xMphmBHEDG4WBfLjE8e9Lm+0LUgs5y8d/eEqxFiIHmkN7e0CBf9tGFT/GMZZmeAfXZkYVtEhsjQfmpZezUSEx7EtizDck8PqVgjzphU2BPLQ9j4bL/19TmjkheYT5QBv3LzZfmUx49HXLMPWVRz6xNQ+Iuu3GgfrKuoAysGH7ENSgPcrxPDVqzqeaQc3avC3ly5sFLWXrsnilo5XrsLnUk3VC5YKrX00rr2US4RhJqaf30V97zO2+HQQ90FPWKorIu1ZbdfDWGzabJKrXXaWfeNN0qfEYIdSMnIXIHiaTjMqIUIqa0uYLPuKjn05R9VlQmnhBXPuuEkrnt52QVRuj+Y3J4ZaoAAAA==',
  ab: 'UklGRsoDAABXRUJQVlA4WAoAAAAQAAAAPwAAPwAAQUxQSK8BAAABkHNb27FHV/h+/mLbtpPKts2xbds2Wtu2PfM30Nvzvt/93E+XKiImACOTHeDkrFP+66woekXnrDjaczK2djTPmztnzvz5CxbMnzdn7tyFi5cuWm0ysdFf/EX7cbGOiX3ZL3ILE7sZdHV6HphNlwmeoQvpKhQe5lV0OXoeumV0RSYeLhvp6t14WNfSNQTxCN5DN+BD52P18/Xy9vJwdY2Jid5G1xTs5+fu7ubiYjaZvbR5D0/euXndug0b1609eHjdL4FHjh5bv37tunVrVq/ucrNq8H76S8qxRjX/X3J+dlVxz5Hkh68KIh/IMTNRDdF3ZRjjC40uDRKsyrdqgbHwDrcpiYHQbkx6yGtlDGyPfcJpagoIXWre8JmZDlJrxAMuE7L9aYCUBzxWJriAPO49hwm+EBn4Vtz4QIj1fCFqciZEx90TMz4D4jOvihgTDY7+1+jGRoOlSx3Z1DAwdc+5SbM4Hmwjoo5RdPmCs9tt26bHgnfBMVsarWBuDr+sbTgO/KMuahkTBhmTz6rNjYaUloKz/xsTC0kVryP/9IZAXo+Tnz6MioTMTk5OdhjhDABWUDgg9AEAALAMAJ0BKkAAQAA+MRSIQqIhIRj5zkggAwSgLgAR9Hzx+/jPsA6VCLq/MxywnuynzZoGyqwVFNGzc01yoQ+7lykOMdZPkdRmRhsmMpk+7GfmL3+2ZYRmaeB+DTXcBMQm66D14cXwOnhHbW5H2YiAAP7wPL/To/xhfUa//+Wf4u3kxgJqsN7XlEwkZT9DGD7EuYPCsjVYvgpalhyEtWJx19hRtqy/xgYOdH5245SMAjFy9qrssbEAQYAxP/c3zcxZWkRvdiFSA2mxtfbTaBCseHoI1B3Hq4VwsYTbCjru4eDK/4YsqR/HiUGuVRKupBbCtiWU2YbOLTn/9BHOeWQq4dajB6J5nSy6qxya91qG3yATDpL3cHAWuJBS7R5hfA14xvnxEyWeI1koOpgo2A2ZF+vhnXrB1RxcLH05EHN1XPJ/Jya+mumhO0UPodLfYVXbq6EwIIN82f/fPVJ2az9l+J9H85i3zg079abSbPJXjqSRPUwjkICoQMCQapecZr6QS4ozPpN9BGdVSvuuUaKKQCOgB8nKkVB8lkSLgwvS9Ilq1QBIgBJ3QGMxeTH6oePBP78YOSsarFwHpeIfbhTzc4pRi3lyO4jor/0Bf3/74HKgx26P6QlFtU+Ud5wpguglNevtp7ZvXL23KeLnTOyUlw74kAAA'
};
// what the letters of the board stand for: [picture, how far, name]
const BG_SP = { 4: ['p4', 4, 'Forward 4'], 5: ['p5', 5, 'Forward 5'], 6: ['p6', 6, 'Forward 6'], '-': ['m4', -4, 'Back 4'], D: ['d1', 7, '1v1 duel'], G: ['g3', 10, '1v3 gauntlet'] };
const BG_RATIO = [['4', 4], ['5', 4], ['6', 4], ['-', 3], ['D', 3], ['G', 3]];   // so many on 72 spaces
const BG_PER = 5.5, BG_LAPS = 3, BG_DIE = { w: 6, gold: 6, silver: 3, bronze: 2 };
const bgOn = (G0 = G) => !!(G0 && G0.timeline && G0.cr && G0.cr.bg === G0.year);
const bgL = () => bgOn() && G.bgi && G.bgi.year === G.year ? G.bgi : null;
const bgNm = id => (G.drivers[id] || {}).name || id, bgCd = id => (G.drivers[id] || {}).code || id, bgSur = id => wpSur(bgNm(id));
const bgD = n => 1 + Math.floor(Math.random() * n), bgSum = a => a.reduce((s, x) => s + x, 0), bgSpc = n => n === 1 ? '1 space' : `${n} spaces`, bgSg = v => v > 0 ? '+' + v : v < 0 ? '−' + -v : '0';
const bgAnd = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
[isCW, isAR, isCC, isWC, isH2GP, isSprintRound] = [isCW, isAR, isCC, isWC, isH2GP, isSprintRound].map(f => notWhen(bgOn, f));
const bgCrash = o => /collision|contact|accident|crash|spun|spin|wall|barrier/i.test(String(o || ''));

// ---------- the board ----------
const bgSize = (N, cars) => Math.max(24, Math.round(N * BG_PER) + (cars <= 14 ? -4 : cars <= 21 ? 0 : 4));
// a random number generator (Mulberry32) that always gives the same row of numbers for the same text (its FNV-1a hash)
function bgRng(s) {
  let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193); h >>>= 0;
  return () => { h = h + 0x6D2B79F5 | 0; let t = Math.imul(h ^ h >>> 15, 1 | h); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
// spaces 1 to 5 and the last 3 before the Finish Line are plain, and two special spaces never lie side by side
function bgMake(T, seed) {
  const R = bgRng(seed), b = Array(T).fill('.'), P = BG_RATIO.flatMap(([k, n]) => Array(Math.floor(T * n / 72)).fill(k)); for (let i = P.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [P[i], P[j]] = [P[j], P[i]]; }
  P.forEach(k => { const c = []; for (let i = 6; i <= T - 4; i++) if (b[i - 1] === '.' && b[i - 2] === '.' && b[i] === '.') c.push(i); if (c.length) b[c[Math.floor(R() * c.length)] - 1] = k; }); return b.join('');
}

// ---------- the season ----------
function bgInit() {
  if (!bgOn()) return null; if (G.bgi && G.bgi.year === G.year) return G.bgi;
  return G.bgi = { v: 1, year: G.year, salt: Math.random().toString(36).slice(2, 10), seed: null, sp: null, pool: [], pos: {}, at: {}, mw: {}, fin: [], full: null, cr: [], cp: {}, dp: {}, line: null, tm: {}, phase: 'idle', cur: null, done: 0, hist: [], ev: [], over: null };
}
const bgT = () => G.bgi.sp ? G.bgi.sp.length : Math.round(G.cal.length * BG_PER);
function bgSay(s, id) { const L = G.bgi; L.ev.push({ r: L.cur ? L.cur.round : L.done + (L.phase === 'over' ? 0 : 1), s, id }); if (L.ev.length > 160) L.ev.shift(); }
const bgFin = id => G.bgi.fin.includes(id);
// a driver who comes in during the season starts level with the last of those who have been there since round 1
function bgJoin(ids) {
  const L = G.bgi, nw = ids.filter(id => G.drivers[id] && !L.pool.includes(id)); if (!nw.length) return;
  const on = F => F.filter(id => ids.includes(id) && L.pos[id] != null && !bgFin(id)), F = L.full ? on(L.full).length ? on(L.full) : on(L.pool) : [], at = F.length ? Math.min(...F.map(id => L.pos[id])) : 0;
  nw.forEach(id => { L.pool.push(id); L.pos[id] = at; L.at[id] = L.done; L.mw[id] = 0; if (L.full && at) bgSay(`${bgNm(id)} joins on space ${at}.`, id); }); if (!L.full) L.full = nw.slice();
}
// the order: who has reached the Finish Line, then by space; level: who came to it in the earlier round, more Position Matches won, the better race results
function bgOrder() {
  const L = G.bgi, cb = new Map(), of = id => { if (!cb.has(id)) cb.set(id, countback(G, x => x.id === id)); return cb.get(id); };
  return L.fin.concat(L.pool.filter(id => !bgFin(id)).sort((a, b) => L.pos[b] - L.pos[a] || (L.at[a] || 0) - (L.at[b] || 0) || (L.mw[b] || 0) - (L.mw[a] || 0) || cbCompare(of(a), of(b)) || L.pool.indexOf(a) - L.pool.indexOf(b)));
}
const bgLine = () => G.bgi.line || Object.fromEntries(Object.values(G.drivers).filter(d => d.team).map(d => [d.id, d.team]));
const bgTm = id => G.teams[bgLine()[id] || G.bgi.tm[id] || (G.drivers[id] || {}).team] || { color: '#28303D', name: '' };
const bgMine = id => !!(G.player && !G.spectator && bgLine()[id] === G.player), bgMate = (a, b) => { const l = bgLine(); return !!l[a] && l[a] === l[b]; };
// who is still on the way at this Grand Prix, best place first
const bgField = () => { const l = bgLine(); return bgOrder().filter(id => l[id] && !bgFin(id)); };
const bgPts = () => (G.rules && G.rules.points) || [];
function bgSync() {
  const L = bgL(); if (!L || !L.pool.length) return; Object.values(G.drivers).forEach(d => { d.pts = L.pos[d.id] || 0; d.dropped = 0; });
  Object.values(G.teams).forEach(t => { t.pts = L.cp[t.id] || 0; });
}
fmtSeasonOrder(G0 => G0 === G && !!bgL(), bgOrder);
// for the standings pages and the archive: the space of every driver (d) and the points of every constructor (t) after each round, and the two best drivers of a constructor (two)
function bgSpaces(G0) {
  const L = G0.bgi, H = L ? L.hist.slice() : []; if (!H.length) return null; while (H.length < G0.results.length) H.push(null);   // a race whose dice are not rolled yet
  const T = Object.keys(G0.teams), d = Object.fromEntries(L.pool.map(id => [id, []])), t = Object.fromEntries(T.map(x => [x, []])), c = {}, last = {};
  H.forEach(h => { if (h) { h.rows.forEach(r => { last[r.id] = r.after; }); Object.entries(h.cp).forEach(([k, v]) => { c[k] = (c[k] || 0) + v; }); } L.pool.forEach(id => d[id].push(last[id] || 0)); T.forEach(k => t[k].push(c[k] || 0)); });
  return { cp: 1, d, t, two: Object.fromEntries(T.map(k => [k, Object.entries(L.dp).filter(([x]) => x.split('|')[0] === k).map(([x, v]) => [x.split('|')[1], v]).sort((a, b) => b[1] - a[1]).slice(0, 2)])) };
}
recomputePoints = (function (prev) { return function (G0) { const r = prev.apply(this, arguments); if (G0 === G) bgSync(); return r; }; })(recomputePoints);
titleClinched = (function (prev) { return function (G0) { return bgOn(G0) ? null : prev.apply(this, arguments); }; })(titleClinched);

// ---------- a round, before the dice ----------
const bgRes = round => (G.results || []).find(r => r.round === round && r.year === G.year) || (G.results || [])[round - 1] || null;
const bgPending = () => { const L = bgL(); return !!(L && L.sp && (L.cur || (G.results || []).length > L.done)); };
// the race: the drivers in their order (a driver with two cars counts once, with the better one), who crashed, and who drove whose car
function bgRace(s) {
  const rows = s.rows.filter(r => r.pos >= 1).slice().sort((a, b) => a.pos - b.pos || (a.sharedPart ? 1 : 0) - (b.sharedPart ? 1 : 0)), by = new Map(); rows.forEach(r => { if (!by.has(r.id)) by.set(r.id, r); });
  return { R: [...by.values()], crash: [...new Set(rows.filter(r => r.out && bgCrash(r.out)).map(r => r.id))], line: Object.fromEntries(rows.slice().reverse().map(r => [r.id, r.team])) };
}
// the first four of the race, who of them can't race a match, and who can take their places
function bgTop(R, crash) {
  const L = G.bgi, act = R.filter(r => !bgFin(r.id)), top = act.filter(r => !r.sharedPart).slice(0, 4).map(r => r.id), off = top.filter(id => crash.includes(id) || L.cr.includes(id)).map(id => [id, crash.includes(id) ? 'now' : 'prev']), rest = act.map(r => r.id).filter(id => !top.includes(id)), clean = rest.filter(id => !crash.includes(id) && !L.cr.includes(id));
  return { ord: act.map(r => r.id), top, off, el: !off.length ? [] : clean.length < off.length ? rest : clean, last: off.length > 0 && clean.length < off.length };
}
function bgOpenRound() {
  const L = bgL(); if (!L || !L.sp || L.cur || (G.results || []).length <= L.done) return; try { e15Pending(); } catch (e) { }
  const round = L.done + 1, s = bgRes(round), X = s ? bgRace(s) : { R: [], crash: [], line: {} }; if (s) { L.line = Object.assign({}, bgLine(), X.line); Object.assign(L.tm, L.line); bgJoin(X.R.map(r => r.id)); }
  const t = bgTop(X.R, X.crash); L.cur = { round, before: Object.assign({}, L.pos), ...t, crash: X.crash, res: Object.fromEntries(X.R.map(r => [r.id, [r.pos, r.out || null]])), line: X.line, lucky: null, slots: null, m: [], mi: 0, q: [], qi: 0, du: null, dus: [] };
  if (t.off.length && t.el.length) L.phase = 'lucky'; else bgSlots([]);
}
// everybody rolls one die for the free places; who is level rolls again, as long as it matters
function bgLucky() {
  const L = G.bgi, C = L.cur, need = Math.min(C.off.length, C.el.length), all = [];
  const rank = (ids, from) => { const r = ids.map(id => [id, bgD(6)]).sort((a, b) => b[1] - a[1]); all.push(r); const out = []; for (let i = 0; i < r.length;) { const g = r.filter(x => x[1] === r[i][1]).map(x => x[0]); out.push(...(g.length > 1 && from + i < need ? rank(g, from + i) : g)); i += g.length; } return out; };
  const w = rank(C.el, 0).slice(0, need); C.lucky = all; w.forEach(id => bgSay(`${bgNm(id)} wins a place in the Position Matches in the dice-off.`, id)); bgSlots(w);
}
function bgSlots(w) {
  const L = G.bgi, C = L.cur, W = w.slice(), out = C.off.map(x => x[0]); C.won = w; C.slots = C.top.map(id => out.includes(id) ? W.shift() || null : id); const [a, b, c, d] = C.slots;
  C.m = [{ k: 'p3', a: c || d || null, b: c && d ? d : null }, { k: 'p1', a: a || b || null, b: a && b ? b : null }].filter(m => m.a); C.m.forEach(m => { if (!m.b) { m.w = m.a; m.l = null; } }); C.mi = 0; bgNextMatch();
}
function bgNextMatch() { const L = G.bgi, C = L.cur; while (C.mi < C.m.length && C.m[C.mi].w) C.mi++; if (C.mi < C.m.length) L.phase = 'match'; else bgQueue(); }
const BG_TAG = { p1w: ['Won the P1 Position Match', ['w', 'gold']], p1l: ['Lost the P1 Position Match', ['w', 'silver']], p3w: ['Won the P3 Position Match', ['w', 'bronze']], p3l: ['Lost the P3 Position Match', ['w']] };
// who rolls when: the first four of the matches, then the others in the order of the race
function bgQueue() {
  const L = G.bgi, C = L.cur, S = []; ['p1', 'p3'].forEach(k => { const m = C.m.find(x => x.k === k); if (m) [['w', m.w], ['l', m.l]].forEach(([y, id]) => { if (id) S.push([id, k + y]); }); }); C.ord.forEach(id => { if (!S.some(x => x[0] === id)) S.push([id, '']); });
  C.q = S.map(([id, tag]) => ({ id, pos: C.res[id][0], out: C.res[id][1], tag, dice: tag ? BG_TAG[tag][1] : ['w'] })); C.qi = 0; L.phase = 'move'; if (!C.q.length) bgEndRound();
}

// ---------- moving ----------
function bgMv(id, k) {
  const L = G.bgi, a = L.pos[id], T = L.sp.length, t = Math.min(T, k > 0 ? a + k : a <= 1 ? a : Math.max(1, a + k)); if (t === a) return t; L.pos[id] = t; L.at[id] = L.cur.round;
  if (t === T) { L.fin.push(id); const p = L.fin.length; bgSay(p === 1 ? `${bgNm(id)} reaches the Finish Line and is the ${G.year} World Champion.` : `${bgNm(id)} reaches the Finish Line and takes ${fiaOrd(p)} place in the championship.`, id); if (p < 4) news(G, p === 1 ? `🏁 ${bgNm(id)} reaches the Finish Line and is the ${G.year} Board Game Island World Champion.` : `🏁 Board Game Island: ${bgNm(id)} takes ${fiaOrd(p)} place in the championship.`); }
  return t;
}
const bgTurn = () => { const L = bgL(); return L && L.phase === 'move' && L.cur ? L.cur.q[L.cur.qi] || null : null; };
// the whole turn of the driver who is next, up to a duel. x.b collects the steps for the screen:
// ['dice', [[value, die]…], sum] ['go', from, to, why] ['fin', place] ['duel', driver, rival, won, [[id, from, to]…], gap] ['gaunt', driver, rivals, place, [from, to]] ['txt', words]
// Only the space he reaches with his dice counts: a space he is moved to does nothing
function bgRoll() {
  const L = G.bgi, x = bgTurn(); if (!x || x.b) return x; const id = x.id, b = x.b = [], v = x.dice.map(k => [bgD(BG_DIE[k]), k]), s = x.sum = bgSum(v.map(y => y[0]));
  const go = (k, why) => { const a = L.pos[id], t = bgMv(id, k); if (t !== a) b.push(['go', a, t, why]); if (t === L.sp.length) b.push(['fin', L.fin.indexOf(id) + 1]); return t; };
  b.push(['dice', v, s]); const t = go(s, ''), S = BG_SP[L.sp[t - 1]]; if (!S || bgFin(id)) { bgTail(); return x; }
  if (S[0] === 'd1' || S[0] === 'g3') { if (bgDuelOpen(id, S[0] === 'd1' ? 'd' : 'g')) return x; b.push(['txt', `${S[2]}: nobody is left to race`]); } else go(S[1], S[2]);
  bgTail(); return x;
}
// the end of a turn. After the last one the round stays open until its turn has been shown (A.bggo, bgStep)
function bgTail() { const L = G.bgi, C = L.cur, x = C.q[C.qi]; x.done = true; C.qi++; L.phase = 'move'; }

// ---------- duels and gauntlets ----------
// a rating for driver and car together, on this circuit
const bgRate = id => { const d = G.drivers[id] || {}, t = bgTm(id), tr = WK && WK.track || roundTrack(G, Math.min(G.round, G.cal.length - 1)); let c = 75; try { c = carScore(G, t, tr); } catch (e) { } return 0.6 * c + 0.25 * (d.pace || 75) + 0.15 * (d.craft || 75); };
const bgK = () => G.year < 1975 ? 0.22 : G.year < 2006 ? 0.42 : 0.7;   // measured on 260 simulated duels in each of five seasons
// the chance to beat all of them
const bgWinP = (a, ids) => { const r = bgRate(a), k = bgK(); return 1 / (1 + bgSum(ids.map(q => Math.exp((bgRate(q) - r) * k)))); };
const bgRivals = id => bgField().filter(q => q !== id);
// the AI's rival for a 1v1 duel. A team-mate only if nobody else is left, or in the last two rounds if he is the only one ahead and the title is still in reach
function bgTargetAI(id) {
  const L = G.bgi, me = L.pos[id], T = L.sp.length, all = bgRivals(id), P = q => L.pos[q], N = G.cal.length, R = L.cur.round, ahead = all.filter(q => P(q) > me);
  const free = R >= N - 1 && !L.fin.length && ahead.length === 1 && bgMate(id, ahead[0]) && P(ahead[0]) - me <= 7 + 22 * (N - R), ok = all.filter(q => free || !bgMate(id, q)), r = ok.length ? ok : all; if (!r.length) return null;
  if (r.some(q => T - P(q) <= 10 || P(q) - me >= 8)) return r[0];                               // stop the runaway leader
  const near = r.filter(q => P(q) - me >= 1 && P(q) - me <= 14); if (near.length) return near[0];   // the best placed he can overtake
  if (bgField()[0] === id) return r[0];                                                          // in the lead himself: the next one
  const up = r.filter(q => P(q) >= me), z = (up.length ? up : r), d = Math.min(...z.map(q => Math.abs(P(q) - me))); return z.filter(q => Math.abs(P(q) - me) === d).sort((a, b) => bgRate(a) - bgRate(b))[0];
}
// the AI's three rivals for a gauntlet: the slowest ones without a team-mate, and of two who are equally fast the closer one on the board
function bgThreeAI(id) {
  const L = G.bgi, all = bgRivals(id), ok = all.filter(q => !bgMate(id, q)), r = ok.length >= 3 ? ok : ok.concat(all.filter(q => bgMate(id, q)));
  return r.map(q => [q, Math.round(bgRate(q)), Math.abs(L.pos[q] - L.pos[id])]).sort((a, b) => a[1] - b[1] || a[2] - b[2]).slice(0, 3).map(x => x[0]);
}
function bgDuelOpen(id, k) {
  const L = G.bgi, all = bgRivals(id); if (!all.length) return false; const D = L.cur.du = { k, a: id, ids: null, ai: k === 'd' ? [bgTargetAI(id)] : bgThreeAI(id), pick: [] }; L.phase = k === 'd' ? 'duel' : 'gaunt'; if (!bgMine(id)) bgDuelSet(D.ai); return true;
}
function bgDuelSet(ids) { const D = G.bgi.cur.du; D.ids = ids; delete D.pick; bgSay(D.k === 'd' ? `${bgNm(D.a)} calls out ${bgNm(ids[0])} for a duel.` : `${bgNm(D.a)} faces ${bgAnd(ids.map(bgNm))} in a gauntlet.`, D.a); }
// what has to be raced now: { k, a, ids }
function bgNow() { const L = bgL(), C = L && L.cur; if (!C) return null; if (L.phase === 'match') { const m = C.m[C.mi]; return { k: m.k, a: m.a, ids: [m.b], m }; } return (L.phase === 'duel' || L.phase === 'gaunt') && C.du.ids ? C.du : null; }
// a match, a duel or a gauntlet is over. o: the drivers, best first; gap: the margin of the winner
function bgOver(o, gap) {
  const L = G.bgi, C = L.cur, D = bgNow(); if (!D) return;
  if (D.m) { const m = D.m; m.w = o[0]; m.l = o[1]; m.gap = gap; L.mw[m.w] = (L.mw[m.w] || 0) + 1; bgSay(`${bgNm(m.w)} beats ${bgNm(m.l)} in the ${m.k.toUpperCase()} Position Match.`, m.w); bgNextMatch(); bgSync(); return autosave(); }
  const x = C.q[C.qi], id = D.a, p = o.indexOf(id) + 1, win = D.win = p === 1, a = L.pos[id]; D.gap = gap; D.o = o; C.dus.push(D); C.du = null;
  if (D.k === 'd') { const q = D.ids[0], q0 = L.pos[q], t = win ? bgMv(id, 7) : a, q1 = win ? bgMv(q, -7) : q0; x.b.push(['duel', id, q, win, win ? [[id, a, t], [q, q0, q1]] : [], gap]); bgSay(win ? `${bgNm(id)} beats ${bgNm(q)}: ${bgSur(id)} is on ${t}, ${bgSur(q)} back on ${q1}.` : `${bgNm(id)} loses his duel against ${bgNm(q)}.`, id); }
  else { const t = win ? bgMv(id, 10) : a; x.b.push(['gaunt', id, D.ids, p, [a, t]]); bgSay(win ? `${bgNm(id)} beats ${D.ids.length === 1 ? 'his rival' : D.ids.length === 2 ? 'both rivals' : 'all three rivals'} and is on ${t}.` : `${bgNm(id)} comes ${fiaOrd(p)} in his gauntlet.`, id); }
  if (bgFin(id)) x.b.push(['fin', L.fin.indexOf(id) + 1]); bgTail(); bgSync(); autosave();
}
// without cars, for a round that is settled after its weekend is gone
function bgDry() {
  const D = bgNow(), left = [D.a, ...D.ids], o = [], k = bgK(); while (left.length) { const w = left.map(q => Math.exp(bgRate(q) * k)), t = Math.random() * bgSum(w); let s = 0, i = w.findIndex(v => (s += v) >= t); if (i < 0) i = 0; o.push(left.splice(i, 1)[0]); } bgOver(o, '');
}

// ---------- the end of a round ----------
function bgEndRound() {
  const L = G.bgi, C = L.cur, s = bgRes(C.round), Q = new Map(C.q.map(x => [x.id, x])), rows = L.pool.map(id => { const x = Q.get(id) || {}; return { id, before: C.before[id] || 0, after: L.pos[id], sum: x.sum || 0, tag: x.tag || '', dice: x.dice || [], b: x.b || [] }; });
  // the constructors: the points of the season for the places on the board. A driver scores for the team he raced for in this round
  const P = bgPts(), cp = {}, dp = {}; bgOrder().slice(0, P.length).forEach((id, i) => { const t = C.line[id]; if (!t || !P[i]) return; cp[t] = (cp[t] || 0) + P[i]; dp[id] = P[i]; L.dp[t + '|' + id] = (L.dp[t + '|' + id] || 0) + P[i]; }); Object.entries(cp).forEach(([t, v]) => { L.cp[t] = (L.cp[t] || 0) + v; });
  L.hist.push({ round: C.round, track: s ? s.track : null, rows, off: C.off, lucky: C.lucky, won: C.won || [], m: C.m.filter(m => m.b), dus: C.dus.map(d => ({ k: d.k, a: d.a, ids: d.ids, win: d.win, gap: d.gap, p: d.o.indexOf(d.a) + 1 })), fin: L.fin.slice(), line: C.line, cp, dp });
  if (s) { const dl = new Map(rows.map(r => [r.id, r.after - r.before])); s.rows.forEach(r => { const v = r.sharedPart && s.rows.some(x => x !== r && x.id === r.id) ? 0 : dl.get(r.id) || 0; r.pts = v; const d = G.drivers[r.id]; if (d && d.res && d.res.length) d.res[d.res.length - 1] = v; }); }
  L.cr = C.crash; L.done = C.round; L.cur = null; L.phase = 'idle'; bgSync();
  if (L.done >= G.cal.length) {
    const o = bgOrder(); L.phase = 'over'; L.over = o; L.names = Object.fromEntries(o.map(id => [id, [bgNm(id), bgTm(id).name, bgTm(id).color]]));
    if (!L.fin.length && o[0]) { bgSay(`Nobody has reached the Finish Line. ${bgNm(o[0])} is furthest ahead on space ${L.pos[o[0]]} and is the ${G.year} World Champion.`, o[0]); news(G, `🏁 ${bgNm(o[0])} is furthest ahead on the board and is the ${G.year} Board Game Island World Champion.`); }
    const t = standingsTeams(G)[0]; if (t) bgSay(`${t.name} is the constructors’ champion with ${t.pts} points.`);
  }
  autosave();
}
// settle everything that is open without asking: a round that is skipped, run in the background or left behind
function bgStep(real) {
  const L = G.bgi; if (L.phase === 'lucky') return bgLucky(); if (L.phase === 'move') return bgTurn() ? bgRoll() : bgEndRound();
  if ((L.phase === 'duel' || L.phase === 'gaunt') && !L.cur.du.ids) bgDuelSet(L.cur.du.ai); if (!(real && WK && WK.bg && WK.stage === 'results' && bgRun(true))) bgDry();
}
function bgAuto(real) { const L = bgL(); let k = 0; while (L && bgPending() && k++ < 900) if (L.cur) bgStep(real); else bgOpenRound(); }

// ---------- the board on screen ----------
// BGV: how the board is shown (not saved). While a turn is being played: id: the driver, x: his turn, step: the next step to show, pos: the
// spaces shown so far, busy. run: play by itself, t: timer, raf: the frame that is due, wait: [turn, step, spaces] to go on with when the
// page opens after a duel, at: when the page was drawn, g: the board as it is drawn now
const BGV = { pos: null, id: null, x: null, step: 0, run: false, busy: false, t: null, raf: 0, wait: null, at: 0, g: null, batch: false };
const bgPh = () => window.innerWidth < 900, bgEl = id => document.getElementById(id);
// rows of spaces, one to the right and the next one back to the left: as many in a row as make the spaces biggest
function bgGeo(T, W, H, ph) {
  const n = T + 1, gp = ph ? 0.32 : 0.36; let C = 6, S = (W - 20) / 6; if (!ph) { S = 0; for (let c = 7; c <= 44; c++) { const r = Math.ceil(n / c), s = Math.min((W - 28) / c, (H - 24) / (r * (1 + gp) - gp + 0.3)); if (s > S) { S = s; C = c; } } }
  const R = Math.ceil(n / C), h = ph ? R * S * (1 + gp) + 16 : H, x0 = (W - C * S) / 2, y0 = ph ? 8 : (h - (R * (1 + gp) - gp + 0.3) * S) / 2;
  const c = i => { const r = Math.floor(i / C), q = i % C; return { x: x0 + ((r % 2 ? C - 1 - q : q) + 0.5) * S, y: y0 + r * S * (1 + gp) + S / 2, a: r % 2 ? 180 : 0, q, r }; };
  const at = u => { u = clamp(u, 0, T); const i = Math.floor(u), f = u - i, A = c(i); if (!f) return A; const B = c(i + 1); return { x: A.x + (B.x - A.x) * f, y: A.y + (B.y - A.y) * f, a: A.r === B.r ? A.a : 90 }; };
  return { T, W, H: h, S, C, R, gp, at };
}
const BG_DEFS = `<defs>${Object.entries(BG_IMG).map(([k, v]) => `<symbol id="bgt-${k}" viewBox="0 0 ${k[0] === 'a' ? '64 64' : '128 128'}"><image href="data:image/webp;base64,${v}" width="${k[0] === 'a' ? 64 : 128}" height="${k[0] === 'a' ? 64 : 128}"/></symbol>`).join('')}</defs>`;
// one space at x, y, z wide. dir: where its arrow points (degrees, 0: up)
function bgSpaceSvg(k, x, y, z, dir) {
  const q = z / 128, w = 64 * q * (dir % 180 ? 0.87 : 1), h = `<use href="#bgt-${k}" x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${z.toFixed(1)}" height="${z.toFixed(1)}"/>`; if (k[0] !== 'p' && k !== 'm4') return h;
  return h + `<use href="#bgt-${k === 'm4' ? 'ab' : 'af'}" transform="translate(${(x + 64 * q).toFixed(1)} ${(y + (k === 'm4' ? 83 : 44) * q).toFixed(1)}) rotate(${(dir + (k === 'm4' ? 180 : 0)) % 360})" x="${(-w / 2).toFixed(1)}" y="${(-w / 2).toFixed(1)}" width="${w.toFixed(1)}" height="${w.toFixed(1)}"/>`;
}
function bgTiles(g, sp) {
  const S = g.S, z = S - 3; let h = '';
  for (let i = 0; i <= g.T; i++) {
    const m = g.at(i), x = m.x - z / 2, y = m.y - z / 2, k = sp[i - 1]; if (m.q === g.C - 1 && i < g.T) { const v = m.y + S / 2, w = S * g.gp; h += `<rect class="lk" x="${(m.x - S * 0.2).toFixed(1)}" y="${(v - 3).toFixed(1)}" width="${(S * 0.4).toFixed(1)}" height="${(w + 5).toFixed(1)}"/><path class="ar" d="M${(m.x - S * 0.1).toFixed(1)} ${(v + w * 0.3).toFixed(1)}l${(S * 0.1).toFixed(1)} ${(S * 0.11).toFixed(1)} ${(S * 0.1).toFixed(1)}-${(S * 0.11).toFixed(1)}"/>`; }
    if (i === g.T) { const u = z / 6; let c = ''; for (let a = 0; a < 6; a++) for (let b = 0; b < 6; b++) if ((a + b) % 2) c += `M${(x + a * u).toFixed(1)} ${(y + b * u).toFixed(1)}h${u.toFixed(1)}v${u.toFixed(1)}h-${u.toFixed(1)}z`; h += `<rect class="fl" x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${z.toFixed(1)}" height="${z.toFixed(1)}"/><path d="${c}" fill="#0E1116"/>`; }
    else h += bgSpaceSvg(BG_SP[k] ? BG_SP[k][0] : 'n', x, y, z, k === '-' ? m.q === 0 && m.r ? 0 : m.r % 2 ? 90 : 270 : m.q === g.C - 1 ? 180 : m.r % 2 ? 270 : 90);   // along the way, down or up where the row ends
    if (!i) h += `<text class="st" x="${m.x.toFixed(1)}" y="${(m.y + S * 0.08).toFixed(1)}" font-size="${(S * 0.23).toFixed(1)}">START</text>`;
    if (i === g.T || i && i % 5 === 0 && g.T - i > 2 && m.q !== g.C - 1) h += `<text class="${i === g.T ? 'fn' : 'nu'}" x="${i === g.T ? clamp(m.x, 40, g.W - 40).toFixed(1) : m.x.toFixed(1)}" y="${(m.y + S / 2 + Math.min(14, S * g.gp * 0.72)).toFixed(1)}">${i === g.T ? 'FINISH ' : ''}${i}</text>`;
  }
  return h;
}
// a car from above, with the driver's code on it
function bgCarSvg(id) {
  const t = bgTm(id), i = dkInk(t.color); return `<g id="bc-${id}" class="bc ${bgMine(id) || !G.player && id === G.follow ? 'me' : ''}" data-prof="${id}"><g class="b"><path class="hw" d="M-15-9.500h8v4h-8zM-15 5.500h8v4h-8zM8-9.500h7v4h-7zM8 5.500h7v4h-7z"/><path class="hb" fill="${t.color}" d="M-20-6.500h4.500v1.500H8C13-5 16-3 17-2.500V-7h3.500V7H17V2.500C16 3 13 5 8 5H-15.500V6.500H-20Z"/></g><text class="cd" y="3.300" fill="${i}">${esc(bgCd(id))}</text></g>`;
}
const bgPosOf = id => BGV.pos && BGV.pos[id] != null ? BGV.pos[id] : G.bgi.pos[id] || 0;
const bgMap = wait => { if (!wait) setTimeout(bgDraw, 0); return `<div class="bg-map"><svg width="0" height="0" style="position:absolute" aria-hidden="true">${BG_DEFS}</svg><div class="bg-box" id="bgbox"></div><div class="bg-lg">${[['p5', 'Forward 4, 5 or 6'], ['m4', 'Back 4'], ['d1', 'Duel: +7, the rival −7'], ['g3', 'Beat three rivals: +10']].map(([k, t]) => `<span><svg viewBox="0 0 128 128">${bgSpaceSvg(k, 0, 0, 128, k === 'm4' ? 270 : 90)}</svg>${t}</span>`).join('')}</div></div>`; };
// draw the board into its box, in the size the box has now
function bgDraw() {
  const b = bgEl('bgbox'), L = bgL(); if (!b || !L) return; const W = b.clientWidth, ph = bgPh(), H = b.clientHeight; if (W < 80) return;
  if (!L.sp) { b.innerHTML = `<p class="bg-no">The board is drawn when the round 1 weekend opens.</p>`; return; }
  const g = BGV.g = bgGeo(L.sp.length, W, ph ? 0 : Math.max(240, H), ph);
  b.innerHTML = `<svg id="bgsvg" viewBox="0 0 ${W} ${g.H.toFixed(0)}" style="height:${g.H.toFixed(0)}px" role="img" aria-label="The board with ${L.sp.length} spaces and the cars on it">${bgTiles(g, L.sp)}<g id="bgcars">${bgOrder().slice().reverse().map(bgCarSvg).join('')}</g><g id="bgmore"></g></svg>`; bgPlaceAll();
}
window.addEventListener('resize', () => { if (bgEl('bgbox') && !BGV.busy) bgDraw(); });
function bgPut(el, u, dy) {
  const g = BGV.g, m = g.at(u), k = Math.min(1.7, g.S / 50) * 0.98; el._u = u; el._d = dy; el.setAttribute('transform', `translate(${m.x.toFixed(1)} ${(m.y + dy).toFixed(1)}) scale(${k.toFixed(3)})`); el.firstChild.setAttribute('transform', `rotate(${m.a})`);
}
// where every car stands on its space: one above the other, and a number for those who find no room
function bgPlaceAll() {
  const g = BGV.g, by = {}, now = BGV.id; if (!g || !bgEl('bgsvg')) return; bgOrder().forEach(id => (by[bgPosOf(id)] = by[bgPosOf(id)] || []).push(id)); let more = '';
  Object.entries(by).forEach(([p, ids]) => {
    if (now && ids.includes(now)) { ids.splice(ids.indexOf(now), 1); ids.unshift(now); } const n = ids.length, show = Math.min(n, 3);
    ids.forEach((id, k) => { const el = bgEl('bc-' + id); if (!el) return; el.style.display = k >= show ? 'none' : ''; bgPut(el, +p, (k - (show - 1) / 2) * g.S * 0.31); });
    if (n > 3) { const m = g.at(+p); more += `<g transform="translate(${(m.x + g.S * 0.32).toFixed(1)} ${(m.y - g.S * 0.46).toFixed(1)})"><rect x="-13" y="-9" width="26" height="18" rx="9"/><text y="4">+${n - 3}</text></g>`; }
  }); bgEl('bgmore').innerHTML = more;
}

// ---------- the panel beside the board ----------
const BG_PIP = [[], [4], [0, 8], [0, 4, 8], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8]];
const bgDie = (v, c = '') => `<svg class="bg-die ${c}" viewBox="0 0 24 24"><rect x=".5" y=".5" width="23" height="23" rx="5"/>${BG_PIP[v].map(i => `<circle cx="${6 + i % 3 * 6}" cy="${6 + Math.floor(i / 3) * 6}" r="2.1"/>`).join('')}</svg>`;
const BG_DN = { w: 'standard die', gold: 'gold die (1 to 6)', silver: 'silver die (1 to 3)', bronze: 'bronze die (1 or 2)' };
const bgDiceTx = d => bgAnd(d.map(k => BG_DN[k])), bgDiceSh = d => d.map(k => `<i class="${k}">d${BG_DIE[k]}</i>`).join('+');
function bgTile(id, o = {}) {
  const t = bgTm(id), d = G.drivers[id] || {}; return `<${o.a ? `button data-a="${o.a}" data-v="${id}"` : `div data-prof="${id}"`} class="tb-d ${bgMine(id) ? 'me' : ''} ${o.cls || ''}" style="--tc:${t.color};--ti:${dkInk(t.color)}"><span>${dkFlag(d.nat)}<b>${esc(bgSur(id))}</b></span><small>${o.x != null ? o.x : bgPosOf(id)}</small></${o.a ? 'button' : 'div'}>`;
}
const bgOn1 = id => bgFin(id) ? 'finished' : `on ${bgPosOf(id)}`;
// one step of a turn: in words, and with its dice
function bgStepHtml(s, big) {
  const w = t => `<p>${t}</p>`, T = G.bgi.sp.length;
  if (s[0] === 'dice') return `<div class="bg-dice ${big ? 'big' : ''}">${s[1].map(([v, k]) => bgDie(v, k)).join('')}<b>${s[2]}</b></div>`;
  if (s[0] === 'go') return w(`${s[3] ? `<b>${esc(s[3])}</b>: space` : 'Space'} ${s[1]} to ${s[2]}`);
  if (s[0] === 'fin') return w(`<b class="ld-up">${s[1] === 1 ? `Finish Line: ${G.year} World Champion` : `Finish Line: ${fiaOrd(s[1])} place in the championship`}</b>`);
  if (s[0] === 'duel') return w(s[3] ? `<b class="ld-up">Duel won</b> against ${esc(bgNm(s[2]))}: 7 forward, and the rival 7 back` : `<b class="ld-dn">Duel lost</b> against ${esc(bgNm(s[2]))}: nobody moves`);
  if (s[0] === 'gaunt') return w(s[3] === 1 ? `<b class="ld-up">Gauntlet won</b> against ${esc(bgAnd(s[2].map(bgSur)))}: 10 forward` : `<b class="ld-dn">${fiaOrd(s[3])} in the gauntlet</b> against ${esc(bgAnd(s[2].map(bgSur)))}: no spaces`);
  return w(esc(s[1]));
}
const bgTagTx = x => x.tag ? BG_TAG[x.tag][0] : x.out ? `${x.out}` : `Finished P${x.pos}`;
const bgNowHtml = x => `${bgTile(x.id, { cls: 'bg-now' })}<p class="bg-why">${esc(bgTagTx(x))}. ${bgDiceTx(x.dice).replace(/^./, c => c.toUpperCase())}.</p>`;
function bgQueueHtml() {
  const C = G.bgi.cur; return `<div class="bg-q">${C.q.map((x, i) => { const t = bgTm(x.id), dn = x.done && !(BGV.busy && i === C.qi - 1), v = dn ? G.bgi.pos[x.id] - (C.before[x.id] || 0) : 0; return `<div class="${i === C.qi && !BGV.busy || BGV.busy && x.id === BGV.id ? 'now' : dn ? 'done' : ''} ${bgMine(x.id) ? 'me' : ''}" style="--tc:${t.color}"><small>${x.tag ? x.tag.slice(0, 2).toUpperCase() + ' match' : x.out ? 'OUT' : 'P' + x.pos}</small><b>${esc(bgCd(x.id))}</b><em>${dn ? bgSg(v) : bgDiceSh(x.dice)}</em></div>`; }).join('')}</div>`;
}
function bgTable(n) {
  const L = G.bgi, C = L.cur, h = C ? null : L.hist[L.hist.length - 1], ids = bgOrder().slice(0, n || 99); if (!L.pool.length) return pgTx('Everybody starts in front of space 1 when the round 1 weekend opens.');
  return pgTable([['#', 9, 'n'], ['Driver', 45], ['Round', 16, 'ra'], ['Space', 30, 'ra']], ids.map((id, i) => { const w = C ? C.before[id] || 0 : (h && h.rows.find(r => r.id === id) || {}).before, v = w != null ? bgPosOf(id) - w : 0, f = L.fin.indexOf(id), on = f >= 0 && !(BGV.busy && BGV.id === id); return { col: bgTm(id).color, prof: id, me: bgMine(id) || !G.player && id === G.follow, c: [i + 1, pgNm(bgNm(id)), bgSg(v), `<b>${on ? f ? 'Finished' : 'Champion' : bgPosOf(id)}</b>`] }; }));
}
function bgTeams() {
  const L = G.bgi, h = L.hist[L.hist.length - 1], T = standingsTeams(G).filter(t => (L.cp[t.id] || 0) > 0 || Object.values(bgLine()).includes(t.id)); return pgTable([['#', 9, 'n'], ['Constructor', 51], ['Round', 18, 'ra'], ['Points', 22, 'ra']], T.map((t, i) => ({ col: t.color, tprof: t.id, me: t.id === G.player, c: [i + 1, `<b>${esc(t.name)}</b>`, h && h.cp[t.id] ? '+' + h.cp[t.id] : 0, `<b>${L.cp[t.id] || 0}</b>`] })));
}
const bgFeed = (n, r) => { const a = G.bgi.ev.filter(x => r == null || x.r === r).slice(-n).reverse(); return a.length ? `<div class="lm-ev">${a.map(x => `<div><small>R${x.r}</small> ${esc(x.s)}</div>`).join('')}</div>` : ''; };
const bgWhy = C => C.off.map(([id, w]) => `${bgNm(id)} crashed ${w === 'now' ? 'in this race' : 'in the last race'}`);
// the dice-off: who rolls, and once it is over every roll
function bgLuckyHtml() {
  const C = G.bgi.cur; if (!C.off.length) return ''; const why = `<p>${esc(bgAnd(bgWhy(C)))}, so ${C.off.length === 1 ? 'he' : 'they'} can’t race a Position Match and ${C.off.length === 1 ? 'rolls' : 'roll'} one die with the others.</p>`;
  if (!C.lucky) return `<h3>Dice-off</h3>${why}<p>${C.last ? 'Too few drivers are without a crash, so everybody below the first four rolls' : 'Every driver below the first four without a crash rolls one die'}. The best ${C.off.length === 1 ? 'takes the free place' : `${C.off.length} take the free places`}.</p><div class="bg-lk">${C.el.map(id => `<span style="--tc:${bgTm(id).color}">${esc(bgCd(id))}</span>`).join('')}</div>`;
  return `<h3>Dice-off</h3>${why}<p>${C.won.map(id => `<b>${esc(bgNm(id))}</b>`).join(' and ')} ${C.won.length === 1 ? 'wins the dice-off and races' : 'win the dice-off and race'} in the Position Matches.</p>${C.lucky.map((r, i) => `${i ? '<p class="dk-mut small">Level, so they roll again:</p>' : ''}<div class="bg-lk">${r.map(([id, v]) => `<span class="${C.won.includes(id) ? 'w' : ''}" style="--tc:${bgTm(id).color}">${esc(bgCd(id))} ${bgDie(v)}</span>`).join('')}</div>`).join('')}`;
}
const BG_PRIZE = { p1: 'The winner rolls the standard and the gold die, the loser the standard and the silver die.', p3: 'The winner rolls the standard and the bronze die, the loser only the standard die.' };
const bgMDone = C => C.m.filter(m => m.w).map(m => `<p>${m.k.toUpperCase()} Position Match: <b>${esc(bgNm(m.w))}</b> ${m.l ? `beats ${esc(bgNm(m.l))}${/\d/.test(m.gap || '') ? ` by ${m.gap}` : ''}` : 'has no rival'}.</p>`).join('');
function bgSide() {
  const L = G.bgi, C = L.cur; let h = ''; if (!L.sp) return '';
  if (L.phase === 'lucky') h += bgLuckyHtml();
  else if (L.phase === 'match') { const m = C.m[C.mi]; h += `<h3>${m.k.toUpperCase()} Position Match</h3><div class="sf-vs">${bgTile(m.a, { x: bgOn1(m.a) })}<em>v</em>${bgTile(m.b, { x: bgOn1(m.b) })}</div><p>${BG_LAPS} laps side by side, in their own cars. ${BG_PRIZE[m.k]}</p>${bgMDone(C)}${bgLuckyHtml()}`; }
  else if (['move', 'duel', 'gaunt'].includes(L.phase)) {
    const x = BGV.x && C.q.includes(BGV.x) ? BGV.x : null, nx = bgTurn(), du = L.phase !== 'move', show = BGV.busy ? x : du ? C.q[C.qi] : null;
    if (du && !BGV.busy) h += bgDuelHtml();
    if (show) h += `<h3>${bgMine(show.id) ? 'Your driver' : 'Rolling now'}</h3>${bgNowHtml(show)}<div id="bgsteps" class="bg-steps">${BGV.busy ? '' : show.b.map(s => bgStepHtml(s, 1)).join('')}</div>`;
    else { if (x) h += `<h3>${esc(bgNm(x.id))}, now ${bgOn1(x.id)}</h3><div id="bgsteps" class="bg-steps"></div>`; if (nx) h += `<h3>${bgMine(nx.id) ? 'Your driver is next' : 'Next'}</h3>${bgNowHtml(nx)}`; if (!C.qi) h += bgMDone(C); if (!nx) h += '<p>Everybody has rolled.</p>'; }
    h += `<h3>This round <span class="dk-mut small">the winner rolls first</span></h3>${bgQueueHtml()}`;
  } else { const r = L.hist[L.hist.length - 1]; if (L.phase === 'over') h += `<div class="tb-crown">${esc(bgNm(L.over[0]))} is the ${G.year} World Champion</div>`; if (r) h += `<h3>Round ${r.round} is over</h3>${bgFeed(12, r.round)}`; }
  return noEmo(h + `<h3>The board <span class="dk-mut small">${L.sp.length} spaces</span></h3>${bgTable()}<h3>Constructors <span class="dk-mut small">points for the places on the board</span></h3>${bgTeams()}`);
}
function bgDuelHtml() {
  const L = G.bgi, D = L.cur.du, d = D.k === 'd', pc = ids => Math.round(clamp(bgWinP(D.a, ids), 0.02, 0.98) * 100) + '%', txt = `${BG_LAPS} laps side by side, in their own cars. ${d ? 'If he wins, he goes 7 forward and the rival 7 back. If he loses, nobody moves.' : `He goes 10 forward if he beats ${D.ids && D.ids.length < 3 ? 'everybody' : 'all three'}.`}`;
  if (D.ids) return `<h3>${d ? '1v1 duel' : '1v3 gauntlet'}</h3>${d ? `<div class="sf-vs">${bgTile(D.a, { x: bgOn1(D.a) })}<em>v</em>${bgTile(D.ids[0], { x: bgOn1(D.ids[0]) })}</div>` : `<div class="bg-g3">${[D.a, ...D.ids].map(id => bgTile(id, { x: bgOn1(id) })).join('')}</div>`}<p>${txt} His chance is ${pc(D.ids)}.</p>`;
  const all = bgRivals(D.a), n = Math.min(3, all.length), P = D.pick; return `<h3>${d ? '1v1 duel' : '1v3 gauntlet'}: ${esc(bgSur(D.a))} ${d ? 'calls out…' : `picks ${n === 3 ? 'three rivals' : `${n} rival${n > 1 ? 's' : ''}`}`}</h3><p>${txt.replace('their own', 'your own')}${d ? '' : ` ${P.length} of ${n} picked${P.length ? `, chance ${pc(P)}` : ''}.`}</p>${pgBts([pgBt(`Take the AI’s choice: ${esc(bgAnd(D.ai.map(bgSur)))}`, 'bgai')])}<div class="tb-pool w">${all.map(q => bgTile(q, { a: 'bgpick', cls: P.includes(q) ? 'on' : '', x: `${bgOn1(q)}, chance ${pc([q])}` })).join('')}</div>`;
}
function bgFoot() {
  const L = G.bgi, b = (a, t, x = '') => `<button data-a="${a}" ${x}>${t}</button>`, pri = 'class="pri" data-enter="1"', sp = '<span class="sp"></span>', skip = b('bgskip', 'Skip to the end of the round');
  if (L.phase === 'lucky') return `${sp}${skip}${b('bggo', 'Roll the dice-off', pri)}`;
  if (L.phase === 'move' || BGV.busy) { const x = BGV.busy ? null : bgTurn(); if (!x && !BGV.busy) return `${sp}${b('bggo', 'Finish the round', pri)}`; return `<span class="dk-mut kbhint">ENTER to roll.</span>${sp}${skip}${b('bgrun', BGV.run ? 'Pause' : 'Play by itself')}${b('bggo', x ? `Roll for ${esc(bgSur(x.id))}` : 'Show the result', pri)}`; }
  if (L.cur) return `${sp}${skip}${bgNow() ? b('bgrace', 'Simulate it', 'data-v="sim"') + b('bgrace', L.phase === 'match' ? 'Watch the match' : L.phase === 'duel' ? 'Watch the duel' : 'Watch the gauntlet', pri) : ''}`;
  return `${sp}${b('bgres', 'Race results')}${b(G.round >= G.cal.length ? 'endseason' : 'tohq', 'Continue', pri)}`;
}

// ---------- a turn on the screen ----------
const bgQuick = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } };
function bgStop() { clearTimeout(BGV.t); cancelAnimationFrame(BGV.raf); BGV.t = null; BGV.raf = 0; }
// drive cars along the board: M0 = [[id, from, to]…]
function bgDrive(M0, ms, done) {
  const M = M0.map(([id, a, b]) => ({ el: bgEl('bc-' + id), a, b, d: 0 })).filter(m => m.el), t0 = performance.now(); M.forEach(m => { m.d = m.el._d || 0; m.el.style.display = ''; m.el.parentNode.appendChild(m.el); });
  const f = now => { const u = clamp((now - t0) / ms, 0, 1), e = u < 0.5 ? 2 * u * u : 1 - (2 - 2 * u) ** 2 / 2; M.forEach(m => bgPut(m.el, m.a + (m.b - m.a) * e, m.d * (1 - Math.min(1, u * 4)))); if (M[0]) bgFollow(M[0].el); if (u < 1) BGV.raf = requestAnimationFrame(f); else done(); }; BGV.raf = requestAnimationFrame(f);
}
// on a phone the board is longer than the screen: keep the car in view
function bgFollow(el, soft) { const b = bgEl('bgbox'); if (!b || !el || b.scrollHeight <= b.clientHeight + 4) return; const r = el.getBoundingClientRect(), q = b.getBoundingClientRect(), y = b.scrollTop + r.top - q.top - q.height / 2; if (soft) b.scrollTo({ top: y, behavior: 'smooth' }); else b.scrollTop += (y - b.scrollTop) * 0.2; }
// play the steps of a turn from step k on. pos: where the cars stood before it
function bgPlay(x, k, pos) {
  bgStop(); Object.assign(BGV, { id: x.id, x, step: k, pos: Object.assign({}, pos), busy: true }); bgPaint(); if (bgQuick()) return bgPlayEnd(); bgFollow(bgEl('bc-' + x.id), true); BGV.t = setTimeout(bgStepNext, 200);
}
function bgStepNext() {
  const x = BGV.x, s = x.b[BGV.step], box = bgEl('bgsteps'); if (!s) { BGV.t = setTimeout(bgPlayEnd, BGV.run ? 350 : 60); return; } if (!box) return bgPlayEnd(); BGV.step++;
  const d = document.createElement('div'); d.innerHTML = bgStepHtml(s, 1); box.appendChild(d); const next = ms => { BGV.t = setTimeout(bgStepNext, ms); }, P = BGV.pos;
  if (s[0] === 'dice') { const end = d.innerHTML, t0 = Date.now(), R = () => { if (Date.now() - t0 > 520) { d.innerHTML = end; return next(320); } d.innerHTML = `<div class="bg-dice big rl">${s[1].map(([, k]) => bgDie(bgD(BG_DIE[k]), k)).join('')}</div>`; BGV.t = setTimeout(R, 70); }; return R(); }   // the dice roll for a moment before they show the result
  const M = s[0] === 'go' ? [[x.id, s[1], s[2]]] : s[0] === 'duel' ? s[4] : s[0] === 'gaunt' && s[4][0] !== s[4][1] ? [[x.id, ...s[4]]] : []; if (!M.length) return next(600);
  const far = Math.max(...M.map(m => Math.abs(m[2] - m[1]))); bgDrive(M, clamp(260 + far * 75, 380, 1150), () => { M.forEach(m => { P[m[0]] = m[2]; }); bgPlaceAll(); next(s[0] === 'go' ? 160 : 500); });
}
function bgPlayEnd() {
  const L = bgL(), x = BGV.x; bgStop(); BGV.busy = false; BGV.pos = null; if (!L || !bgEl('bgsvg')) return; const box = bgEl('bgsteps'); if (box && x) box.innerHTML = x.b.map(s => bgStepHtml(s, 1)).join('');
  if (L.phase !== 'move') { BGV.run = BGV.run && !!L.cur; if (!L.cur) return render(); }   // the round is over
  bgPaint(1); if (BGV.run && L.phase === 'move') BGV.t = setTimeout(() => A.bggo(), bgTurn() ? 420 : 1600);
}
// redraw what changes: the cars, the panel and the buttons. keep: leave the steps of the last turn where they are
function bgPaint(keep) {
  const L = bgL(), s = bgEl('bgside'), f = bgEl('bgfoot'); if (!L || !s) return; const st = keep && bgEl('bgsteps') ? bgEl('bgsteps').innerHTML : ''; s.innerHTML = bgSide(); if (st && bgEl('bgsteps')) bgEl('bgsteps').innerHTML = st; f.innerHTML = noEmo(bgFoot()); bgPlaceAll();
}
function bgPage() {
  const L = G.bgi; BGV.at = Date.now(); bgStop(); BGV.busy = false; BGV.pos = null;
  setTimeout(() => { bgDraw(); if (!bgEl('bgsvg')) return; const w = BGV.wait; BGV.wait = null; if (w && L.year === G.year) return bgPlay(...w); const x = bgTurn(); if (x) bgFollow(bgEl('bc-' + x.id), true); if (BGV.run && L.phase === 'move') BGV.t = setTimeout(() => A.bggo(), 700); }, 0);
  return pgFrame({ cls: 'land bgp', flag: WK.track.cc, title: 'BOARD GAME ISLAND', code: String(G.year), sub: `${esc(WK.track.short)}, round ${WK.bg.r + 1} of ${G.cal.length}`, track: WK.track, body: `<div class="wp-fmt dk tb"><div class="bg-grid">${bgMap(1)}<div class="bg-side" id="bgside">${bgSide()}</div></div></div><div class="dk-fpfoot" id="bgfoot">${bgFoot()}</div>` });
}
// a roll: the driver who is next takes his whole turn, and the screen plays it
A.bggo = () => {
  const L = bgL(); if (!L) return; if (BGV.busy) return bgPlayEnd(); if (L.phase === 'lucky') { bgLucky(); autosave(); return render(); }
  const x = bgTurn(); if (!x) { if (L.cur && L.phase === 'move') { bgStop(); BGV.run = false; BGV.x = null; bgEndRound(); bgSync(); autosave(); render(); } return; }   // everybody has rolled: the round is over
  const pos = Object.assign({}, L.pos); bgRoll(); bgSync(); autosave(); bgPlay(x, 0, pos);
};
A.bgrun = () => { BGV.run = !BGV.run; if (BGV.run && !BGV.busy && bgTurn()) return A.bggo(); if (!BGV.run && !BGV.busy) bgStop(); const f = bgEl('bgfoot'); if (f) f.innerHTML = bgFoot(); };
A.bgskip = () => { BGV.run = false; bgStop(); const L = bgL(), r = L && L.cur && L.cur.round; let k = 0; while (L && L.cur && L.cur.round === r && k++ < 400) bgStep(true); Object.assign(BGV, { wait: null, x: null, busy: false }); bgSync(); autosave(); render(); };
A.bgpick = el => {
  const L = bgL(), D = L && L.cur && L.cur.du, id = el.dataset.v; if (!D || D.ids || !bgRivals(D.a).includes(id)) return; const n = Math.min(3, bgRivals(D.a).length), i = D.pick.indexOf(id); if (D.k === 'd') bgDuelSet([id]); else { if (i >= 0) D.pick.splice(i, 1); else D.pick.push(id); if (D.pick.length === n) bgDuelSet(D.pick.slice()); } autosave(); bgPaint(1);
};
A.bgai = () => { const L = bgL(), D = L && L.cur && L.cur.du; if (!D || D.ids) return; bgDuelSet(D.ai); autosave(); bgPaint(1); };
A.bgrace = el => { if (!bgNow()) return; const L = bgL(), x = L.phase !== 'match' ? L.cur.q[L.cur.qi] : null, k = x ? x.b.length : 0, pos = Object.assign({}, L.pos); if (el.dataset.v === 'sim' || !bgRun(false)) { if (!bgRun(true)) bgDry(); if (x) BGV.wait = [x, k, pos]; render(); } };
A.bgres = () => { WK.bg.open = 0; render(); window.scrollTo(0, 0); };
// Enter held down must not run past a match, a duel or the end of the round
lmHold = (function (prev) { return function (e, b) { return prev.apply(this, arguments) || !!bgEl('bgside') && (e.repeat || b.dataset.a !== 'bggo' && Date.now() - BGV.at < 400); }; })(lmHold);

// ---------- the season planner ----------
PLAN_FMT.push({ k: 'bg', ic: 'board', name: 'Board Game Island', text: 'Dice after every race. First to the Finish Line is champion.', a: 'bgtog', when: () => G.timeline, init: () => { if (SPRP.bg == null) SPRP.bg = !!(G.cr && G.cr.bg === G.year); },
  lock: 'While Board Game Island is on, every round is a standard weekend and the other formats are off.', more: () => `<label class="pg-fld bg-cd"><span>Board code (optional)</span><input type="text" data-bgcode placeholder="A new board" value="${esc(SPRP.bgCode || '')}" autocomplete="off" spellcheck="false"></label>${bgRulesHtml()}` });
document.addEventListener('input', e => { if (e.target && e.target.dataset && e.target.dataset.bgcode != null) SPRP.bgCode = e.target.value.trim(); });
function bgRulesHtml() {
  const L = bgL(), N = G.cal.length, T = L && L.sp ? L.sp.length : 0, P = bgPts(), li = [
    `<b>The board.</b> ${T ? `It has ${T} spaces` : `With ${N} rounds it has ${bgSize(N, 18)} spaces, 4 more with 22 cars or more and 4 fewer with 14 or fewer`}. After every race the drivers roll dice and move. The first to reach the Finish Line is World Champion, the next ones take second, third and so on. He goes on racing for his team. If nobody gets there, the title goes to the driver furthest ahead after the last race.`,
    `<b>Position Matches.</b> After the Grand Prix P3 races P4, and P1 races P2: ${BG_LAPS} laps side by side, in their own cars.`,
    `<b>The dice.</b> The winner of the P1 match rolls a standard and a gold die (2 to 12), the loser a standard and a silver die (2 to 9). The winner of the P3 match rolls a standard and a bronze die (2 to 8), the loser one standard die. Everybody else rolls one standard die, in the order of the race. A car that breaks down rolls too.`,
    `<b>Crashes.</b> A driver who crashed in this race or in the one before can’t race a Position Match and rolls one die. The drivers from P5 down without a crash roll a die for his place.`,
    `<b>On the board:</b> the arrows take a driver 4, 5 or 6 spaces forward or 4 back. Only the space he reaches with his dice counts. Spaces 1 to 5 and the last 3 are plain.`,
    `<b>1v1 duel:</b> he calls out a rival. If he wins, he goes 7 forward and the rival 7 back. If he loses, nobody moves.`,
    `<b>1v3 gauntlet:</b> he picks three rivals. He goes 10 forward if he beats all three.`,
    `<b>New drivers</b> start level with the last driver who has been there since round 1.`,
    `<b>Constructors:</b> after every round the drivers score the points of the season (${P.join(', ')}) for their places on the board, for the team they raced for.`,
    `<b>Level on a space:</b> who came to it in the earlier round is ahead, then who has won more Position Matches, then the better race results.`];
  return `${L && L.seed ? `<p class="bg-seed">Board code of this season: <b>${esc(L.seed)}</b>. Type it into the Season Planner to play the same board again.</p>` : ''}<ul class="lm-rules tb-rules">${li.map(x => `<li>${x}</li>`).join('')}</ul>`;
}
A.bgtog = () => { SPRP.bg = !SPRP.bg; if (SPRP.bg) { SPRP.ld = false; sprClearAll(); } render(); };
A.ldtog = (function (prev) { return function () { prev.apply(this, arguments); if (SPRP.ld && SPRP.bg) { SPRP.bg = false; render(); } }; })(A.ldtog);
fmtPlannerBlock('bg', 'Board Game Island is on: every round is a standard weekend');
A.sprdone = (function (prev) { return function () {
  const on = !!SPRP.bg, code = SPRP.bgCode; if (on) SPRP.ld = false; const r = prev.apply(this, arguments); G.cr = G.cr || {};
  if (on) { G.cr.bg = G.year; if (G.cr.ladder === G.year) delete G.cr.ladder; ['sprintR', 'h2R', 'wcR', 'ccR', 'arR', 'cwR'].forEach(k => { G.cr[k] = []; }); G.sprPlanY = G.year; const L = bgInit(); if (code && !L.sp) L.salt = code.split('_').pop().replace(/[^\w-]/g, '').slice(0, 40) || L.salt; ldModesOff(); }
  else if (G.cr.bg === G.year) delete G.cr.bg;
  SPRP.bg = null; SPRP.bgCode = ''; autosave(); return r;
}; })(A.sprdone);
rdFmt = (function (prev) { return function () { if (bgOn()) return { k: 'bg', ic: '🎲', s: 'BOARD', l: 'Board Game Island · Position Matches and dice after the race' }; return prev.apply(this, arguments); }; })(rdFmt);
fmtWholeSeason(bgOn, 'Board Game Island');

// ---------- the weekend ----------
startWeekend = (function (prev) { return function () {
  if (bgL() && bgPending()) bgAuto(true);   // a round left behind is settled before the next one begins
  const r = prev.apply(this, arguments);
  if (WK && bgOn()) {
    const L = bgInit(); L.line = Object.fromEntries(WK.entries.map(e => [e.d.id, e.t.id])); Object.assign(L.tm, L.line);
    if (!L.sp) { const n = Math.min(WK.entries.length, WK.crLim || 99); L.seed = [G.year, G.cal.length, n, L.salt].join('_'); L.sp = bgMake(bgSize(G.cal.length, n), L.seed); bgSay(`The board of the season has ${L.sp.length} spaces.`); }
    bgJoin(WK.entries.map(e => e.d.id)); WK.bg = { r: G.round, open: 0, cur: null }; Object.assign(BGV, { x: null, id: null, wait: null }); bgSync(); render();
  }
  return r;
}; })(startWeekend);
WKF.bg = {
  on: () => !!(WK && WK.bg && bgL()), nopts: true, name: 'Board Game Island', tab: 'Board', html: () => `<div class="tb"><div class="bg-grid tabv">${bgMap()}<div class="bg-side"><h3>The board</h3>${bgTable()}<h3>Constructors</h3>${bgTeams()}</div></div></div>`,
  next() {
    if (WK.stage !== 'grid') return null; const f = WKF.bg.next; let x; WKF.bg.next = null; try { x = wpNow(); } finally { WKF.bg.next = f; } if (!x || !x.text) return x; const cr = G.bgi.cr.filter(id => WK.entries.some(e => e.d.id === id) && !bgFin(id));
    x.text = [x.text[0].replace(' for the points.', '.'), `After the race P1 races P2 and P3 races P4 for better dice. Then everybody rolls and moves on the board.${cr.length ? ` ${esc(bgAnd(cr.map(bgNm)))} crashed in the last race and can’t race a Position Match.` : ''}`]; return x;
  }
};
applyRaceResult = (function (prev) { return function (G0, race, wk) { const out = prev.apply(this, arguments); if (G0 === G && wk && wk.bg) bgSync(); return out; }; })(applyRaceResult);
// Continue on the results page opens the board; without a click (a round run in the background) everything is settled at once
const bgGate = prev => function (el) {
  const L = WK && WK.bg && WK.stage === 'results' ? bgL() : null;
  if (L && bgPending()) { if (el && el.dataset) { if (!L.cur) { BGV.x = null; bgOpenRound(); } WK.bg.open = 1; render(); window.scrollTo(0, 0); return; } bgAuto(true); }
  BGV.run = false; return prev.apply(this, arguments);
};
A.tohq = bgGate(A.tohq);
A.endseason = (function (prev) { return function () { if (bgL() && bgPending()) bgAuto(false); return prev.apply(this, arguments); }; })(A.endseason);   // the season can't close on an open round
A.endseason = bgGate(A.endseason);
WK_GO.push(() => { const L = WK && WK.bg && bgL(); return L && bgPending() ? L.cur ? 'Back to the board' : 'To the board' : ''; });
viewWeekend = (function (prev) { return function () { return WK && WK.bg && WK.bg.open && WK.stage === 'results' && bgL() ? bgPage() : prev.apply(this, arguments); }; })(viewWeekend);

// ---------- the matches on the track ----------
let BG_GP = null;   // the Grand Prix, put back after a match
// the car he drives: his own of this weekend, or one of his team if he only took over a car during the race
const bgEntry = id => WK.entries.find(e => e.d.id === id) || (G.drivers[id] && G.teams[bgLine()[id]] ? { d: G.drivers[id], t: G.teams[bgLine()[id]], setup: 0.6, tyreKnow: 0.3, qualiPrep: 0.3 } : null);
const BG_KN = { p1: 'P1 Position Match', p3: 'P3 Position Match', d: '1v1 duel', g: '1v3 gauntlet' };
A.startrace = (function (prev) { return function () {
  const W = WK && WK.bg, D = W && W.cur ? bgNow() : null; if (!D) return prev.apply(this, arguments);
  const keep = WK.grid, ids = [D.a, ...D.ids]; for (let i = ids.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [ids[i], ids[j]] = [ids[j], ids[i]]; }   // who starts on the inside is drawn by lot
  WK.grid = ids.map(bgEntry).filter(Boolean); WK.clockOff = 0; WK.stage = 'wbreak'; WK.salt = 'bg' + D.k + G.bgi.cur.dus.length; try { return prev.apply(this, arguments); } finally { WK.grid = keep; delete WK.salt; }
}; })(A.startrace);
hxChain('raceInit', race => {
  const W = WK && WK.bg; if (!W || race.wk !== WK || race.sprint || !bgL()) return;
  if (!W.cur) { race.bg = {}; race.msg('🎲 Board Game Island · after the race P1 races P2 and P3 races P4 for better dice. Then everybody rolls. Who crashes can’t race a Position Match in this round and the next.', true); return; }
  const D = bgNow(); race.laps = BG_LAPS; race.short = true; race.rules = Object.assign({}, race.rules, { twoCompound: false, sc: false, vsc: false }); race.bg = { k: D.k, a: D.a, ids: [D.a, ...D.ids] }; fmtNoDns(race);
  race.cars.forEach((c, i) => { c.share = null; if (race.wet <= 0.22) { c.tyre = 'S'; c.used = new Set(['S']); } c.wear = 0; c.dist = -5 - i * 0.5; });
  race.msg(`⚔️ Board Game Island · ${BG_KN[D.k]} · ${bgNm(D.a)} against ${bgAnd(D.ids.map(bgNm))} · ${BG_LAPS} laps side by side. ${D.m ? BG_PRIZE[D.k] : D.k === 'd' ? `If ${bgSur(D.a)} wins, he goes 7 spaces forward and ${bgSur(D.ids[0])} 7 back.` : `${bgSur(D.a)} has to beat ${D.ids.length === 3 ? 'all three' : 'everybody'} for 10 spaces.`}`, true);
});
hxMul('passMul', (m, race, c, a) => race.bg && race.bg.k ? c.curLT < a.curLT * 0.998 ? Infinity : m * 2 : m);   // a clearly faster car is not held up for three laps
['doPit', 'aiPit'].forEach(f => { const prev = Race.prototype[f]; Race.prototype[f] = function (c) { if (this.bg && this.bg.k && !wcEmergency(this, c)) { c.pitReq = null; return null; } return prev.apply(this, arguments); }; });
finishRace = (function (prev) { return function () {
  const R = RACE, W = WK && WK.bg; if (!R || R.sprint || !R.bg || !W) return prev.apply(this, arguments); if (!R.bg.k) { BG_GP = R; return prev.apply(this, arguments); }
  cancelAnimationFrame(raf); const o = R.order(), c = o.filter(x => !x.out).concat(o.filter(x => x.out)), ids = c.map(x => x.d.id).concat(R.bg.ids.filter(id => !c.some(x => x.d.id === id))), L = bgL(), x = L.cur && L.phase !== 'match' ? L.cur.q[L.cur.qi] : null, k = x && x.b ? x.b.length : 0, pos = Object.assign({}, L.pos);
  W.cur = null; RACE = BG_GP && BG_GP.wk === WK ? BG_GP : null; WK.stage = 'results'; W.open = 1;
  if (bgNow()) { bgOver(ids, c[1] && !c[1].out && c[0].finishT != null && c[1].finishT != null ? (c[1].finishT - c[0].finishT).toFixed(3) + ' s' : c[1] && c[1].out ? 'the other car retired' : ''); if (x) BGV.wait = [x, k, pos]; }
  if (!E14_BG && !BGV.batch) { autosave(); render(); window.scrollTo(0, 0); }
}; })(finishRace);
// run what is next: on the track, or straight to its result
function bgRun(sim) {
  const D = bgNow(); if (!D || !WK || !WK.bg || ![D.a, ...D.ids].every(bgEntry)) return false; WK.bg.cur = D.k; if (!sim) { A.startrace(); return true; }
  const was = BGV.batch; BGV.batch = true; try { A.startrace(true); if (!RACE || !RACE.bg || !RACE.bg.k) return false; raceToFlag(); } finally { BGV.batch = was; WK.bg.cur = null; } return D.m ? !!D.m.w : !!D.o;
}

// ---------- results and standings ----------
// the race result page: what every driver goes on to, and once the dice are rolled the spaces won and lost
function bgRaceStand(k) {
  const L = bgL(), s = L && bgRes(k + 1); if (!s || !L.sp) return null; const h = L.hist.find(x => x.round === k + 1), H0 = L.hist.filter(x => x.round <= k), H1 = L.hist.filter(x => x.round <= k + 1), pts = H => { const t = {}; H.forEach(x => Object.entries(x.cp).forEach(([i, v]) => { t[i] = (t[i] || 0) + v; })); return new Map(Object.entries(t)); };
  let now, was, dl; if (h) { now = new Map(h.rows.map(r => [r.id, r.after])); was = new Map(h.rows.map(r => [r.id, r.before])); dl = new Map(h.rows.map(r => [r.id, bgSg(r.after - r.before)])); }
  else { const C = L.cur && L.cur.round === k + 1 ? L.cur : null, X = bgRace(s), t = bgTop(X.R, X.crash); was = new Map(L.pool.map(id => [id, C ? C.before[id] || 0 : L.pos[id]])); now = new Map(L.pool.map(id => [id, L.pos[id]])); dl = new Map(X.R.map(r => { const i = t.top.indexOf(r.id); return [r.id, bgFin(r.id) ? 'Finished' : i < 0 ? '1 die' : t.off.some(x => x[0] === r.id) ? '1 die (crash)' : i < 2 ? 'P1 match' : 'P3 match']; })); }
  const fin = H => H.length ? H[H.length - 1].fin : [], ord = (m, F) => F.concat([...now.keys()].filter(id => !F.includes(id)).sort((a, b) => (m.get(b) || 0) - (m.get(a) || 0)));
  return { now, was, dl, ordNow: h && h === L.hist[L.hist.length - 1] ? bgOrder() : ord(now, fin(H1)), ordWas: ord(was, fin(H0)), fD: v => v, fT: v => v, no: '', h: h ? 'Spaces' : 'Next', title: 'THE BOARD', col: 'Space', tNow: pts(H1), tWas: pts(H0), tTitle: 'CONSTRUCTORS: POINTS FOR THE PLACES ON THE BOARD' };
}
thRaceStand = (function (prev) { return function (k) { return prev.apply(this, arguments) || bgRaceStand(k); }; })(thRaceStand);
thStandLD = (function (prev) { return function (S) { const r = prev.apply(this, arguments), L = bgL(); return r || !L || L.year !== S.year ? r : { v: 2, col: 'Space', tip: 'Spaces won or lost', hist: L.hist.map(h => ({ round: h.round, st: 0, rows: h.rows })) }; }; })(thStandLD);
// what a turn did, in a few words
const bgStepsTx = b => b.map((s, i) => s[0] === 'dice' ? `rolled ${s[1].map(x => x[0]).join(' and ')}` : s[0] === 'go' ? s[3] || '' : s[0] === 'fin' ? 'Finish Line' : s[0] === 'duel' ? `duel ${s[3] ? 'won against' : 'lost against'} ${esc(bgCd(s[2]))}` : s[0] === 'gaunt' ? `gauntlet ${s[3] === 1 ? 'won' : fiaOrd(s[3])} against ${s[2].map(q => esc(bgCd(q))).join(', ')}` : s[1]).filter(Boolean).join(', ');
const bgRoundTable = h => pgTable([['#', 6, 'n'], ['Driver', 26], ['Dice', 13, 'hm'], ['What happened', 37, 'hm'], ['Round', 9, 'ra'], ['Space', 9, 'ra']], h.rows.filter(r => r.b.length || r.after !== r.before).sort((a, b) => b.after - b.before - a.after + a.before).map((r, i) => ({ col: bgTm(r.id).color, prof: r.id, me: bgMine(r.id), c: [i + 1, pgDrv(G.drivers[r.id] || { name: r.id, nat: '' }), r.dice.map(k => 'd' + BG_DIE[k]).join('+'), `<span class="bg-tx">${bgStepsTx(r.b)}</span>`, bgSg(r.after - r.before), `<b>${r.after}</b>`] })));
const bgMatchesTx = h => `${h.off.length ? `<p>${esc(bgAnd(bgWhy(h)))}. ${h.won.length ? `${esc(bgAnd(h.won.map(bgNm)))} won ${h.won.length > 1 ? 'the free places' : 'the free place'} in the dice-off.` : ''}</p>` : ''}${bgMDone(h)}`;
WK_MORE.push(() => { const L = bgL(), W = WK && WK.bg, h = L && W ? L.hist.find(x => x.round === W.r + 1) : null; if (!h) return ''; const n = h.dus.length; return `<div class="tb">${L.phase === 'over' ? `<div class="tb-crown">${esc(bgNm(L.over[0]))} is the ${G.year} World Champion</div>` : ''}<h3 class="grp-h">The board after round ${h.round} <span class="dk-mut small">${n ? `${n} duel${n > 1 ? 's' : ''} and gauntlets`.replace(/^1 duel and gauntlets/, '1 duel or gauntlet') : 'no duels'}</span></h3>${bgMatchesTx(h)}${bgRoundTable(h)}</div>`; });

// ---------- the board beside the track map ----------
FMT_BOARD_IDS.push('bgsb');
fmtOfRace = (function (prev) { return function (R) { if (R && R.bg && !R.sprint) return !R.bg.k ? 'Board Game Island' : R.bg.k === 'd' ? 'Duel' : R.bg.k === 'g' ? 'Gauntlet' : 'Match'; return prev.apply(this, arguments); }; })(fmtOfRace);
// the board in small: coloured squares, and a dot for every car
function bgMini() {
  const L = G.bgi; if (!L.sp) return ''; const g = bgGeo(L.sp.length, 640, 190, false), z = g.S - 2, C = { '.': '#2A3341', 4: '#3E86B8', 5: '#3E86B8', 6: '#3E86B8', '-': '#B04A4A', D: '#5F8A4F', G: '#5F8A4F' }, n = {}; let h = '';
  for (let i = 0; i <= g.T; i++) { const m = g.at(i); h += `<rect x="${(m.x - z / 2).toFixed(1)}" y="${(m.y - z / 2).toFixed(1)}" width="${z.toFixed(1)}" height="${z.toFixed(1)}" rx="2" fill="${i === g.T || !i ? '#E4E7EC' : C[L.sp[i - 1]]}"/>`; if (m.q === g.C - 1 && i < g.T) h += `<rect x="${(m.x - g.S * 0.2).toFixed(1)}" y="${(m.y + z / 2).toFixed(1)}" width="${(g.S * 0.4).toFixed(1)}" height="${(g.S * g.gp + 2).toFixed(1)}" fill="#2A3341"/>`; }
  return `<svg class="bg-mini" viewBox="0 0 640 190" role="img" aria-label="Where the cars are on the board">${h}${bgOrder().slice().reverse().map(id => { const p = L.pos[id] || 0, m = g.at(p), k = n[p] = (n[p] || 0) + 1; return `<circle cx="${(m.x + ((k - 1) % 3 - 1) * g.S * 0.16).toFixed(1)}" cy="${(m.y + (k % 2 ? 1 : -1) * g.S * 0.12).toFixed(1)}" r="${(g.S * 0.24).toFixed(1)}" fill="${bgTm(id).color}" stroke="${bgMine(id) ? '#fff' : '#0E1116'}" stroke-width="1.6"/>`; }).join('')}</svg>`;
}
function bgBoard() {
  const L = bgL(), el = RACE && RACE.bg && L && fmtBoardEl('bgsb', 'ar-sb bg-sb'); if (!el) return; const R = RACE, run = R.order(), B = R.bg;
  if (B.k) { const m = B.k[0] === 'p', w = i => m ? BG_TAG[B.k + (i ? 'l' : 'w')][1].map(k => 'd' + BG_DIE[k]).join(' + ') : null; return setHtml(el, `<div class="ar-rb">${R.laps} laps side by side · ${m ? 'for better dice' : B.k === 'd' ? `${esc(bgSur(B.a))}: 7 forward if he wins, and the rival 7 back` : `${esc(bgSur(B.a))}: 10 forward if he beats everybody`}</div><table class="s5t"><thead><tr><th>Driver</th><th>On space</th><th>If it ends now</th></tr></thead><tbody>${run.map((c, i) => { const lead = run[0].d.id === B.a, me = c.d.id === B.a, t = m ? w(i) : me ? lead ? B.k === 'd' ? '+7' : '+10' : '0' : B.k === 'd' && lead ? '−7' : '0'; return `${s5Tr(c)}${s5Drv(c, i)}<td>${L.pos[c.d.id]}</td><td class="${m ? '' : t[0] === '+' ? 'g' : t[0] === '−' ? 'r' : ''}">${t}</td></tr>`; }).join('')}</tbody></table>`); }
  const mini = BGV.mini && BGV.mini.R === R ? BGV.mini.h : (BGV.mini = { R, h: bgMini() }).h, T = L.sp.length, crash = run.filter(c => c.out && bgCrash(c.out)).map(c => c.d.id), top = run.filter(c => !bgFin(c.d.id)).slice(0, 4).map(c => c.d.id);
  setHtml(el, `${mini}<table class="s5t"><thead><tr><th>Driver</th><th>Space</th><th>To go</th><th>Next</th></tr></thead><tbody>${run.map((c, i) => { const id = c.d.id, f = L.fin.indexOf(id), k = top.indexOf(id), no = crash.includes(id) || L.cr.includes(id); return `${s5Tr(c)}${s5Drv(c, i)}<td>${f >= 0 ? fiaOrd(f + 1) : L.pos[id] || 0}</td><td>${f >= 0 ? '' : T - (L.pos[id] || 0)}</td><td class="nx ${k >= 0 && !no ? 'g' : ''}">${f >= 0 ? 'Finished' : k < 0 ? '1 die' : no ? `1 die, crashed ${crash.includes(id) ? 'now' : 'last race'}` : k < 2 ? 'P1 match' : 'P3 match'}</td></tr>`; }).join('')}</tbody></table>`);
}
updateRaceUI = (function (prev) { return function () {
  const r = prev.apply(this, arguments); if (RACE && RACE.bg && WK && WK.bg && bgL()) { bgBoard(); fmtDock(); if (RACE.bg.k) fmtSessTitle(`${BG_KN[RACE.bg.k].toUpperCase()} · ${RACE.bg.k === 'g' ? `${esc(bgCd(RACE.bg.a))} V ${RACE.bg.ids.slice(1).map(bgCd).map(esc).join(', ')}` : RACE.bg.ids.map(bgCd).map(esc).join(' V ')}`); } return r;
}; })(updateRaceUI);

// ---------- the headquarters ----------
function bgHQ() {
  const L = bgInit(); if (!L) return '<p>Board Game Island is not running this season.</p>'; const h = L.hist[L.hist.length - 1];
  return `<div class="tb">${L.phase === 'over' ? `<div class="tb-crown">${esc(bgNm(L.over[0]))} is the ${G.year} World Champion</div>` : ''}${bgMap()}<div class="bg-two"><div><h3 class="grp-h">The board</h3>${bgTable()}</div><div><h3 class="grp-h">Constructors</h3>${bgTeams()}${L.ev.length ? `<h3 class="grp-h">What happened</h3>${bgFeed(14)}` : ''}</div></div>${h ? `<h3 class="grp-h">Round ${h.round}</h3>${bgMatchesTx(h)}${bgRoundTable(h)}` : ''}<h3 class="grp-h">Rules</h3>${bgRulesHtml()}</div>`;
}
hqTabs = (function (prev) { return function () { const t = prev.apply(this, arguments); if (bgOn() && !t.includes('board')) t.splice(t.indexOf('standings') + 1, 0, 'board'); return t; }; })(hqTabs);
TAB_NAMES.board = 'The board'; HQ_FMT.board = bgHQ;
function bgHqCard(n) { const L = bgL(); if (!L) return ''; return pgBox('Board Game Island', `${L.phase === 'over' ? pgTx(`${esc(bgNm(L.over[0]))} is the champion.`) : ''}${bgMini()}${bgTable(Math.max(n, 12))}`, L.fin.length ? `${L.fin.length} at the Finish Line` : L.sp ? `${L.sp.length} spaces` : ''); }
SEASON_X.push(s => { const L = G && G.bgi; if (!L || L.phase !== 'over' || L.year !== s.year) return ''; return pgBox(`Board Game Island ${L.year}, the final order`, pgTable([['#', 9, 'n'], ['Driver', 40], ['Team', 33], ['Space', 18, 'ra']], L.over.slice(0, 12).map((id, i) => { const [n, t, c] = L.names[id]; return { col: c, c: [i + 1, pgNm(n), esc(t), L.fin.includes(id) ? 'Finished' : L.pos[id]] }; }))); });

// ---------- the FIA papers ----------
function bgDocs() {
  const L = bgL(), W = WK.bg, have = k => docState().list.some(d => d.key === k), race = docSched(WK).race, E = bgNm, add = (k, title, desc, d, m, head, rows, notes) => { if (!have(k)) docAdd(k, 'Board Game Island - ' + title, desc, d, m, { kind: 'bgtab', title: 'Board Game Island - ' + title, head, rows, notes }); };
  if (W.r === 0) { const n = {}; L.sp.split('').forEach((k, i) => { if (BG_SP[k]) (n[k] = n[k] || []).push(i + 1); }); add('bgplan', 'Board of the Season', 'Decision', 0, 700, ['SPACE', 'NUMBER', 'WHERE'], ['4', '5', '6', '-', 'D', 'G'].filter(k => n[k]).map(k => [BG_SP[k][2], n[k].length, n[k].join(', ')]), [`The board has ${L.sp.length} spaces: ${G.cal.length} rounds and ${L.seed.split('_')[2]} cars in round 1.`, `Board code: ${L.seed}`]); }
  const h = L.hist.find(x => x.round === W.r + 1); if (!h) return;
  if (h.off.length) add('bglucky', 'Dice-off', 'Timing Sheet', race[0], race[1] + 125, ['DRIVER', 'ROLLS', 'RESULT'], h.off.map(([id, w]) => [E(id), '', w === 'now' ? 'Crashed in this race' : 'Crashed in the last race']).concat((h.lucky && h.lucky[0] || []).map(([id]) => [E(id), h.lucky.map(r => (r.find(x => x[0] === id) || [])[1]).filter(Boolean).join(', '), h.won.includes(id) ? 'Position Match' : ''])), ['Drivers with a crash in this race or the last one can’t race a Position Match.']);
  if (h.m.length) add('bgmatch', 'Position Matches', 'Timing Sheet', race[0], race[1] + 130, ['MATCH', 'WINNER', 'DICE', 'LOSER', 'LOSER’S DICE', 'MARGIN'], h.m.slice().reverse().map(m => { const D = y => BG_TAG[m.k + y][1].map(k => 'd' + BG_DIE[k]).join(' + '); return [m.k.toUpperCase(), E(m.w), D('w'), E(m.l), D('l'), m.gap || '-']; }), [`${BG_LAPS} laps side by side.`]);
  add('bgroll', 'Dice Rolls', 'Timing Sheet', race[0], race[1] + 140, ['DRIVER', 'DICE', 'WHAT HAPPENED', 'SPACE'], h.rows.filter(r => r.b.length).sort((a, b) => b.after - b.before - a.after + a.before).map(r => [E(r.id), r.dice.map(k => 'd' + BG_DIE[k]).join(' + '), bgStepsTx(r.b).replace(/&amp;/g, '&'), r.after]), ['The first four of the Position Matches roll first, then the others in the order of the race.']);
  if (h.dus.length) add('bgdu', 'Duels and Gauntlets', 'Timing Sheet', race[0], race[1] + 150, ['DRIVER', 'RIVALS', 'RESULT'], h.dus.map(d => [E(d.a), d.ids.map(E).join(', '), d.win ? d.k === 'd' ? 'Won: 7 forward, the rival 7 back' : 'Won: 10 forward' : d.k === 'd' ? 'Lost' : fiaOrd(d.p)]), [`${BG_LAPS} laps side by side.`]);
  add('bgpos', `The Board after Round ${h.round}`, 'Championship Points', race[0], race[1] + 200, ['POS', 'DRIVER', 'BEFORE', 'SPACE'], bgOrder().map((id, i) => { const r = h.rows.find(x => x.id === id) || {}; return [i + 1, E(id), r.before || 0, L.fin.includes(id) ? 'Finish Line' : r.after != null ? r.after : L.pos[id]]; }), [L.fin.length ? `${E(L.fin[0])} is the ${G.year} World Champion.` : `The first driver to reach the Finish Line on space ${L.sp.length} is World Champion.`]);
  add('bgcon', `Constructors after Round ${h.round}`, 'Championship Points', race[0], race[1] + 201, ['POS', 'CONSTRUCTOR', 'THIS ROUND', 'POINTS'], standingsTeams(G).filter(t => L.cp[t.id] || Object.values(h.line).includes(t.id)).map((t, i) => [i + 1, t.name, h.cp[t.id] || 0, t.pts]), [`Points of the ${G.year} season for the places on the board after every round.`]);
}
docsSync = (function (prev) { return function () {
  if (!G || !WK || !WK.bg || !WK.entries || !bgL()) return prev.apply(this, arguments); const oA = docAdd; let r; docAdd = function (key) { if (/^champ/.test(key)) return null; return oA.apply(this, arguments); };   // the board takes the place of the Championship Points
  try { r = prev.apply(this, arguments); } finally { docAdd = oA; } try { bgDocs(); docTab(); } catch (e) { console.error(e); } return r;
}; })(docsSync);
fmtDocTable('bgtab', 'Board Game Island', h => !/^(POS|SPACE|BEFORE|NUMBER|POINTS|THIS ROUND)$/.test(h), h => /^(DRIVER|WINNER|LOSER|CONSTRUCTOR)$/.test(h));
