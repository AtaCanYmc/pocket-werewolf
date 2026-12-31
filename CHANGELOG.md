# Changelog

All notable changes to **Pocket Werewolf** will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

---

## [2.26.0](https://github.com/AtaCanYmc/pocket-werewolf/compare/pocket-werewolf-v2.25.0...pocket-werewolf-v2.26.0) (2026-12-31)


### ✨ Features

* **game:** lead from a game with bots to a room for friends ([#349](https://github.com/AtaCanYmc/pocket-werewolf/issues/349)) ([ad5177e](https://github.com/AtaCanYmc/pocket-werewolf/commit/ad5177eb6ba9980f51c359ec91111199b0386d94))
* **media:** add ten Instagram stories and ten posts ([#348](https://github.com/AtaCanYmc/pocket-werewolf/issues/348)) ([ae5a244](https://github.com/AtaCanYmc/pocket-werewolf/commit/ae5a244e347a642afbc45d11962b5f27da79a08e))
* **narrator:** read the fixed sentences from recordings ([#351](https://github.com/AtaCanYmc/pocket-werewolf/issues/351)) ([58abfdd](https://github.com/AtaCanYmc/pocket-werewolf/commit/58abfdd6daed56cd8406c7aa93e9dd9d2e226d30))


### 🐛 Bug Fixes

* **server:** check the server in browsers without URL.canParse ([#352](https://github.com/AtaCanYmc/pocket-werewolf/issues/352)) ([12a5a13](https://github.com/AtaCanYmc/pocket-werewolf/commit/12a5a13f11b333b3b68158b8e84e502b31ca851b))


### 📚 Documentation

* **readme:** mention Riddle of the day and link [@pocket-werewolf](https://github.com/pocket-werewolf) npm org ([#346](https://github.com/AtaCanYmc/pocket-werewolf/issues/346)) ([8d0e30f](https://github.com/AtaCanYmc/pocket-werewolf/commit/8d0e30fa18ff4a10fac89369f05002c0bc18570c))


### 🧹 Miscellaneous Chores

* **deps-dev:** bump glob from 14.0.7 to 14.0.8 ([#353](https://github.com/AtaCanYmc/pocket-werewolf/issues/353)) ([f9ee382](https://github.com/AtaCanYmc/pocket-werewolf/commit/f9ee38229d1946dbd2350a828c7b4b2e8d0ba760))
* **deps-dev:** bump minimatch from 11.0.13 to 11.0.31 ([#350](https://github.com/AtaCanYmc/pocket-werewolf/issues/350)) ([750ecb1](https://github.com/AtaCanYmc/pocket-werewolf/commit/750ecb13999735ecd23d62a71dfb52eaa8c35148))

## [2.25.0](https://github.com/AtaCanYmc/pocket-werewolf/compare/pocket-werewolf-v2.24.0...pocket-werewolf-v2.25.0) (2026-12-28)


### ✨ Features

* add live AI prompt-injection trial and record MCP results ([#311](https://github.com/AtaCanYmc/pocket-werewolf/issues/311)) ([f00ea7c](https://github.com/AtaCanYmc/pocket-werewolf/commit/f00ea7ce1d33a89a8dd5ce398dd8a78b986d034f))
* **ai:** add structured JSON move parsing, pre-flight token reservation, and prompt injection tests ([#339](https://github.com/AtaCanYmc/pocket-werewolf/issues/339)) ([1946e59](https://github.com/AtaCanYmc/pocket-werewolf/commit/1946e5905699705f31a18bdab30bb73fe90ef0ef))
* cap MCP chat messages, add AI privacy notice and chat-safety tests ([#310](https://github.com/AtaCanYmc/pocket-werewolf/issues/310)) ([e9d358f](https://github.com/AtaCanYmc/pocket-werewolf/commit/e9d358f5acaecb636cf65862f47f1e8643073e8c))
* **cli:** add DX-03 private CLI package (doctor, play, mcp config) ([#321](https://github.com/AtaCanYmc/pocket-werewolf/issues/321)) ([d0eed2c](https://github.com/AtaCanYmc/pocket-werewolf/commit/d0eed2c97b519795118f7e959b071fa1f5cd13db))
* **cli:** add DX-04 standalone ephemeral local server (pocket-werewolf serve) ([#322](https://github.com/AtaCanYmc/pocket-werewolf/issues/322)) ([914f62d](https://github.com/AtaCanYmc/pocket-werewolf/commit/914f62dab607832008e58370fb00197dade4db33))
* **cli:** add DX-06 AI runner commands (ai join, ai new) with budget controls and redaction ([#324](https://github.com/AtaCanYmc/pocket-werewolf/issues/324)) ([cb39501](https://github.com/AtaCanYmc/pocket-werewolf/commit/cb395015489d29801411c50ab6ed9a5ed11efd00))
* **cli:** add DX-07 AI Arena runner (ai arena) with dry-run, budgets, artifacts, and resume ([#325](https://github.com/AtaCanYmc/pocket-werewolf/issues/325)) ([978edb2](https://github.com/AtaCanYmc/pocket-werewolf/commit/978edb2ed5d693b23bf1ea9da9ca2490f1e11f03))
* **dx:** add DX-00 architecture audit, DX-01 SDK workspace, and DX-02 WerewolfClient ([#317](https://github.com/AtaCanYmc/pocket-werewolf/issues/317)) ([b0b827b](https://github.com/AtaCanYmc/pocket-werewolf/commit/b0b827b8430e9c5c61a3396ff6abb84b6fffdfe8))
* **engine:** add optional round guards to gameplay RPCs and cross-role interaction tests ([#320](https://github.com/AtaCanYmc/pocket-werewolf/issues/320)) ([700065e](https://github.com/AtaCanYmc/pocket-werewolf/commit/700065e6c381e8d0e532d5d9edcc5c3978cdabe5))
* **lobby:** add one-click AI invite prompt copy button in ShareModal ([#315](https://github.com/AtaCanYmc/pocket-werewolf/issues/315)) ([69a18de](https://github.com/AtaCanYmc/pocket-werewolf/commit/69a18deff3a693dc7f54c43c1ad33c54f9f82cb8))
* mark AI seats in database, add host toggle and silent AI bot takeover ([#312](https://github.com/AtaCanYmc/pocket-werewolf/issues/312)) ([8fbdec0](https://github.com/AtaCanYmc/pocket-werewolf/commit/8fbdec0b8bd596c603a4d76eabd1ca7c3416c20c))
* **mcp:** add DX-05 private stdio MCP package on top of @pocket-werewolf/sdk ([#323](https://github.com/AtaCanYmc/pocket-werewolf/issues/323)) ([fcb1983](https://github.com/AtaCanYmc/pocket-werewolf/commit/fcb19834e7816895e0daa87f0fb3f3fc81de5631))
* **mcp:** add invite URL join, ready flag, prompt template, --live and mcp:config ([#313](https://github.com/AtaCanYmc/pocket-werewolf/issues/313)) ([9eeb827](https://github.com/AtaCanYmc/pocket-werewolf/commit/9eeb827d856537b8c2a9613877f26ce25d32b052))
* **media:** add a profile cover across three Instagram posts ([#345](https://github.com/AtaCanYmc/pocket-werewolf/issues/345)) ([61c5119](https://github.com/AtaCanYmc/pocket-werewolf/commit/61c5119281c6d1969313d48da1730b0e7fb3084e))
* **media:** add a reel about playing on the TV ([#332](https://github.com/AtaCanYmc/pocket-werewolf/issues/332)) ([769971b](https://github.com/AtaCanYmc/pocket-werewolf/commit/769971bded38bf41aac95f7dbff61805aed41874))
* **media:** add a reel about the cards to print ([#335](https://github.com/AtaCanYmc/pocket-werewolf/issues/335)) ([296f506](https://github.com/AtaCanYmc/pocket-werewolf/commit/296f5066245290d917b13df614fb23d1b4e68204))
* **media:** add reels about playing with an AI and how to play ([#337](https://github.com/AtaCanYmc/pocket-werewolf/issues/337)) ([e189dfa](https://github.com/AtaCanYmc/pocket-werewolf/commit/e189dfa5277b30303f50719ceab4228390117487))
* **media:** give the TV reel its voice ([#334](https://github.com/AtaCanYmc/pocket-werewolf/issues/334)) ([0a35ecb](https://github.com/AtaCanYmc/pocket-werewolf/commit/0a35ecb1e9b1605308f19efcdbf42ba1ecccae03))


### 🐛 Bug Fixes

* address Codex review findings across storage, MCP quota and AI takeover ([#314](https://github.com/AtaCanYmc/pocket-werewolf/issues/314)) ([2347581](https://github.com/AtaCanYmc/pocket-werewolf/commit/23475813594240cbc29c1ce5b11a826dab1b8d97))
* **ci:** harden checkLive.mjs against post-deploy CDN propagation races ([#327](https://github.com/AtaCanYmc/pocket-werewolf/issues/327)) ([7e410a8](https://github.com/AtaCanYmc/pocket-werewolf/commit/7e410a8d7ea9dc748afa898dfc07462d822dd952))
* harden storage access, realtime auth and edge-case tests ([#309](https://github.com/AtaCanYmc/pocket-werewolf/issues/309)) ([7ddff03](https://github.com/AtaCanYmc/pocket-werewolf/commit/7ddff03f5e42fcb26c6eb9f0a03c2d90464c1a19))
* **i18n:** detect navigator.languages, recover stale locale chunks, and deflake ai.test.ts ([#329](https://github.com/AtaCanYmc/pocket-werewolf/issues/329)) ([33265b0](https://github.com/AtaCanYmc/pocket-werewolf/commit/33265b0986b69dc9d18f422a880d54d24659bbcf))
* **packages:** fix IPv6 serve URL crash, /auth/v1/user 401, WS topic validation, secret redaction, and MCP move look-error handling ([#340](https://github.com/AtaCanYmc/pocket-werewolf/issues/340)) ([3d30d31](https://github.com/AtaCanYmc/pocket-werewolf/commit/3d30d31456cee5c298134253be2a4885aa378d8e))
* **security:** block secret keys in setup links, remote HTTP in serverCheck, and oversized decks in arrival ([#341](https://github.com/AtaCanYmc/pocket-werewolf/issues/341)) ([5830096](https://github.com/AtaCanYmc/pocket-werewolf/commit/58300969bb6004381276989c21a88be1f11125d8))
* **security:** prevent MCP look quota reset and strip internal settings in create_room ([#316](https://github.com/AtaCanYmc/pocket-werewolf/issues/316)) ([054f583](https://github.com/AtaCanYmc/pocket-werewolf/commit/054f5836e979ec76f073fa52b6095fd9e5e147fa))
* **security:** rate-limit admin password, allowlist room settings, harden CSP and server URLs ([#318](https://github.com/AtaCanYmc/pocket-werewolf/issues/318)) ([bfcd22f](https://github.com/AtaCanYmc/pocket-werewolf/commit/bfcd22fa8a05f7d88608b5c4bad9e5cbb344774e))
* **utils:** skip empty narrator utterances, reject negative SDK wait revision, and add unit tests ([#343](https://github.com/AtaCanYmc/pocket-werewolf/issues/343)) ([5b9998d](https://github.com/AtaCanYmc/pocket-werewolf/commit/5b9998d7f543a326efc3fd2966c543e57ab15ccc))


### ⚡ Performance Improvements

* **db:** add composite hot-path indexes, eliminate N+1 subqueries in get_player_view(), and add PGlite benchmark ([#338](https://github.com/AtaCanYmc/pocket-werewolf/issues/338)) ([155ed65](https://github.com/AtaCanYmc/pocket-werewolf/commit/155ed6576ad74779de0ffaa0536fef121c3a0c1c))


### 📚 Documentation

* add v2.24.0 to the roadmap ([#306](https://github.com/AtaCanYmc/pocket-werewolf/issues/306)) ([9281017](https://github.com/AtaCanYmc/pocket-werewolf/commit/928101762275067683f1828eb55f8c844da3b680))
* **dx:** sync developer guide and package READMEs for DX-10 ([#330](https://github.com/AtaCanYmc/pocket-werewolf/issues/330)) ([940b40f](https://github.com/AtaCanYmc/pocket-werewolf/commit/940b40fa811db0a3e5f49ddff32aa284b48bb393))
* **mcp:** add DX-08 remote MCP feasibility ADR and presence simulation ([#326](https://github.com/AtaCanYmc/pocket-werewolf/issues/326)) ([6e2da25](https://github.com/AtaCanYmc/pocket-werewolf/commit/6e2da25791cae1ed834b87b2f280ff7545418226))
* **roadmap:** record missing audit follow-ups under Later and Code health ([#319](https://github.com/AtaCanYmc/pocket-werewolf/issues/319)) ([11a0f30](https://github.com/AtaCanYmc/pocket-werewolf/commit/11a0f30046424f7b399cbf49f0b6e6be66be46df))
* say how an AI joins, and bring the guides up to the published packages ([#336](https://github.com/AtaCanYmc/pocket-werewolf/issues/336)) ([1a4e02f](https://github.com/AtaCanYmc/pocket-werewolf/commit/1a4e02f33d5e3ed7a69e1a17af0e8c3555544e31))
* **site:** update GitHub Pages (4 langs), llms.txt, and READMEs for published npm DevKit ([#333](https://github.com/AtaCanYmc/pocket-werewolf/issues/333)) ([937be49](https://github.com/AtaCanYmc/pocket-werewolf/commit/937be49ef1bff7e3e94f51dbd7ff466b29dd5d94))


### 🧹 Miscellaneous Chores

* **packages:** bump [@pocket-werewolf](https://github.com/pocket-werewolf) DevKit to 0.1.0-next.1 and raise CI Supabase timeout ([#344](https://github.com/AtaCanYmc/pocket-werewolf/issues/344)) ([9adf6f4](https://github.com/AtaCanYmc/pocket-werewolf/commit/9adf6f48ac2de79eb25c588383e22a2558b2e64e))
* **packages:** prepare [@pocket-werewolf](https://github.com/pocket-werewolf) 0.1.0-next.0 manifests and OIDC publish workflow ([#331](https://github.com/AtaCanYmc/pocket-werewolf/issues/331)) ([65f5597](https://github.com/AtaCanYmc/pocket-werewolf/commit/65f5597d0aeb704a3404eeee5ed3120471314055))


### 🧪 Tests

* **supabase:** isolate no-server test from local env ([#308](https://github.com/AtaCanYmc/pocket-werewolf/issues/308)) ([f3a4d1e](https://github.com/AtaCanYmc/pocket-werewolf/commit/f3a4d1e6b149bd1f95a847af22698de4ac240ecb))
* **utils:** fix isSameDeck symmetry and add unit tests for 6 core gameplay utils ([#342](https://github.com/AtaCanYmc/pocket-werewolf/issues/342)) ([37116b8](https://github.com/AtaCanYmc/pocket-werewolf/commit/37116b8e1dac40c3879eb469b0d1a69a9b74fef4))


### 👷 Continuous Integration

* **packages:** add DX-09 release qualification gates, dry-run workflow, and checklist ([#328](https://github.com/AtaCanYmc/pocket-werewolf/issues/328)) ([2c749b4](https://github.com/AtaCanYmc/pocket-werewolf/commit/2c749b477b3885d5fa9836c6e808230c605e469a))

## [2.24.0](https://github.com/AtaCanYmc/pocket-werewolf/compare/pocket-werewolf-v2.23.0...pocket-werewolf-v2.24.0) (2026-12-27)


### ✨ Features

* add a riddle of the day ([#284](https://github.com/AtaCanYmc/pocket-werewolf/issues/284)) ([323af7d](https://github.com/AtaCanYmc/pocket-werewolf/commit/323af7d7bd49d51a9bbdab20c389046121618206))
* compare models behind an API key in trial games ([#292](https://github.com/AtaCanYmc/pocket-werewolf/issues/292)) ([6dd660a](https://github.com/AtaCanYmc/pocket-werewolf/commit/6dd660a0c2bbb68cb9c7e135b01a19ae171bc8be))
* let a language model play with your own API key ([#290](https://github.com/AtaCanYmc/pocket-werewolf/issues/290)) ([9d73f69](https://github.com/AtaCanYmc/pocket-werewolf/commit/9d73f69f4ce2e94e0bb5e85081345d2c49909191))
* let an AI join the local game as a player ([#285](https://github.com/AtaCanYmc/pocket-werewolf/issues/285)) ([8dd3444](https://github.com/AtaCanYmc/pocket-werewolf/commit/8dd344400a23a6b7f20f21d5583d0d3170a331e7))
* **media:** add Instagram posts for the paper cards and the 3D plaques ([#305](https://github.com/AtaCanYmc/pocket-werewolf/issues/305)) ([cbecb86](https://github.com/AtaCanYmc/pocket-werewolf/commit/cbecb86e45d7da2da88fc00753b5b8f7a4d11889))
* **media:** add two Instagram reels for New Year's Eve in Turkish ([#280](https://github.com/AtaCanYmc/pocket-werewolf/issues/280)) ([83a945d](https://github.com/AtaCanYmc/pocket-werewolf/commit/83a945d21d973d3fdbdbbb73569b87fb0d771944))
* seat several language models at one table ([#291](https://github.com/AtaCanYmc/pocket-werewolf/issues/291)) ([3e84473](https://github.com/AtaCanYmc/pocket-werewolf/commit/3e8447330c4e1683efb038f5f7e9d986142c6634))
* tell the story of the evening after several games ([#281](https://github.com/AtaCanYmc/pocket-werewolf/issues/281)) ([b5923bc](https://github.com/AtaCanYmc/pocket-werewolf/commit/b5923bc740ab0f9cbc975382debda9f19ea28815))


### 🐛 Bug Fixes

* ask before a link changes the server, and limit what a room can hold ([#298](https://github.com/AtaCanYmc/pocket-werewolf/issues/298)) ([7419bdf](https://github.com/AtaCanYmc/pocket-werewolf/commit/7419bdf7c56af09916dd39d706ba16f54b70a5e8))
* keep a change to the deck while bots are added ([#282](https://github.com/AtaCanYmc/pocket-werewolf/issues/282)) ([e420b31](https://github.com/AtaCanYmc/pocket-werewolf/commit/e420b31da9515125c0900695c336dc5060c09bc6))
* keep the AI from telling its role when someone tricks it ([#293](https://github.com/AtaCanYmc/pocket-werewolf/issues/293)) ([bde7567](https://github.com/AtaCanYmc/pocket-werewolf/commit/bde756742035e1d7549618e7054de5008bfae81b))
* send only recent chat, and open the game after each deployment ([#299](https://github.com/AtaCanYmc/pocket-werewolf/issues/299)) ([7bbf37d](https://github.com/AtaCanYmc/pocket-werewolf/commit/7bbf37d8f6174cdb59ca790f34726db245e8f12a))
* tell people with an old browser to update it ([#294](https://github.com/AtaCanYmc/pocket-werewolf/issues/294)) ([87aec87](https://github.com/AtaCanYmc/pocket-werewolf/commit/87aec872ef1fdfd5c6987a3ebcbe7000cf83750e))


### 📚 Documentation

* bring the roadmap up to date before the test evening ([#297](https://github.com/AtaCanYmc/pocket-werewolf/issues/297)) ([ffd2cb0](https://github.com/AtaCanYmc/pocket-werewolf/commit/ffd2cb0da268218f1fdd8d4d2c1fbb1e0644f5f2))
* compare the alternatives to Supabase ([#304](https://github.com/AtaCanYmc/pocket-werewolf/issues/304)) ([94cca6f](https://github.com/AtaCanYmc/pocket-werewolf/commit/94cca6fa0d7b3766245550998169395f08930e94))
* explain how to move the game off Supabase in an emergency ([#301](https://github.com/AtaCanYmc/pocket-werewolf/issues/301)) ([5a285a8](https://github.com/AtaCanYmc/pocket-werewolf/commit/5a285a88e73f04e381de697a11eebd630f01ff7f))
* explain what Supabase costs and when to change the plan ([#300](https://github.com/AtaCanYmc/pocket-werewolf/issues/300)) ([f9335c0](https://github.com/AtaCanYmc/pocket-werewolf/commit/f9335c0fc2f0c48917ad9842a0f80bbab9c0c01c))
* link to the role plaques for a 3D printer ([#303](https://github.com/AtaCanYmc/pocket-werewolf/issues/303)) ([9b0bdea](https://github.com/AtaCanYmc/pocket-werewolf/commit/9b0bdeadd60ff6ce326453d2c316e023eca2e7aa))
* plan players that are a model behind an API key ([#289](https://github.com/AtaCanYmc/pocket-werewolf/issues/289)) ([f42accc](https://github.com/AtaCanYmc/pocket-werewolf/commit/f42accc7bd485aaf1bff4e516d9a4ae9531a4b54))
* plan players that are an AI ([#283](https://github.com/AtaCanYmc/pocket-werewolf/issues/283)) ([51c8811](https://github.com/AtaCanYmc/pocket-werewolf/commit/51c88114e7d7f3e938f64f5f61d72afb5b63a179))
* put the captions for Instagram in a document of their own ([#278](https://github.com/AtaCanYmc/pocket-werewolf/issues/278)) ([5bff80b](https://github.com/AtaCanYmc/pocket-werewolf/commit/5bff80bdad84724fe733678263b376bbb0b55958))
* record the sign-in limit, the uptime checks and DMARC ([#296](https://github.com/AtaCanYmc/pocket-werewolf/issues/296)) ([5203e09](https://github.com/AtaCanYmc/pocket-werewolf/commit/5203e096d1a90b847c847abfd57579c8ddb92a7a))


### ♻️ Code Refactoring

* let only one file talk to Supabase ([#302](https://github.com/AtaCanYmc/pocket-werewolf/issues/302)) ([4fa1ed6](https://github.com/AtaCanYmc/pocket-werewolf/commit/4fa1ed69a98ddf92fd7a2292ac9d84a49c2862db))


### 🧪 Tests

* add a Bruno collection for the local game ([#288](https://github.com/AtaCanYmc/pocket-werewolf/issues/288)) ([d4d6230](https://github.com/AtaCanYmc/pocket-werewolf/commit/d4d6230faeea664ea6d88f26b1cb035ce9f4ae08))
* cover at least 85% of the app, and fix the player without a browser ([#286](https://github.com/AtaCanYmc/pocket-werewolf/issues/286)) ([ed2c6c5](https://github.com/AtaCanYmc/pocket-werewolf/commit/ed2c6c5c10a77b48871e6b8e3da2dd0c0b639f66))
* play a whole game without live updates ([#295](https://github.com/AtaCanYmc/pocket-werewolf/issues/295)) ([8cf0a8e](https://github.com/AtaCanYmc/pocket-werewolf/commit/8cf0a8e5dc5de4266cd8070449fc5c7ffb933c8c))


### 👷 Continuous Integration

* measure the start pages with Lighthouse ([#287](https://github.com/AtaCanYmc/pocket-werewolf/issues/287)) ([082ae91](https://github.com/AtaCanYmc/pocket-werewolf/commit/082ae9118e62a096962f71e45f3f775403e091e9))

## [2.23.0](https://github.com/AtaCanYmc/pocket-werewolf/compare/pocket-werewolf-v2.22.0...pocket-werewolf-v2.23.0) (2026-12-26)


### ✨ Features

* add a short link for Instagram ([#268](https://github.com/AtaCanYmc/pocket-werewolf/issues/268)) ([ccd3efb](https://github.com/AtaCanYmc/pocket-werewolf/commit/ccd3efba13e4346479b53ba9a71ef128b7732049))
* add short links for TikTok, YouTube, X and LinkedIn ([#270](https://github.com/AtaCanYmc/pocket-werewolf/issues/270)) ([6a99f3b](https://github.com/AtaCanYmc/pocket-werewolf/commit/6a99f3b4324c7b231f2dba8892d3ea66236d14e4))
* **media:** add four more Instagram posts in Turkish ([#274](https://github.com/AtaCanYmc/pocket-werewolf/issues/274)) ([4866ead](https://github.com/AtaCanYmc/pocket-werewolf/commit/4866eadd363bfc5300277ae2d855764ba13f4ef9))
* **media:** add Instagram posts and stories in Turkish ([#255](https://github.com/AtaCanYmc/pocket-werewolf/issues/255)) ([bc91626](https://github.com/AtaCanYmc/pocket-werewolf/commit/bc91626e3e206065c734054fe50c2229c1e2a461))
* **media:** add six more Instagram reels with a Turkish voice ([#257](https://github.com/AtaCanYmc/pocket-werewolf/issues/257)) ([ecd3f4c](https://github.com/AtaCanYmc/pocket-werewolf/commit/ecd3f4c6245eab29b7d587d3c7485c3c36506fd3))
* **media:** add three Instagram reels with a Turkish voice ([#252](https://github.com/AtaCanYmc/pocket-werewolf/issues/252)) ([4187424](https://github.com/AtaCanYmc/pocket-werewolf/commit/41874249d11d7110a6b1f803bcc4d9c57b5916f0))
* offer the phone's browser to players who come from an app ([#273](https://github.com/AtaCanYmc/pocket-werewolf/issues/273)) ([310ecf9](https://github.com/AtaCanYmc/pocket-werewolf/commit/310ecf9407439267ef2c3f8b2655f1718b305659))
* **site:** link to the game on TikTok and YouTube ([#277](https://github.com/AtaCanYmc/pocket-werewolf/issues/277)) ([0194905](https://github.com/AtaCanYmc/pocket-werewolf/commit/01949057b53cebca84d8b8879839a456a8eb6193))
* **site:** take the source of a visit along to the game ([#254](https://github.com/AtaCanYmc/pocket-werewolf/issues/254)) ([f05ef50](https://github.com/AtaCanYmc/pocket-werewolf/commit/f05ef5078afa2b847b415bbe0410091ecb46949c))
* tell our own visits apart in the statistics ([#276](https://github.com/AtaCanYmc/pocket-werewolf/issues/276)) ([d3d3b6b](https://github.com/AtaCanYmc/pocket-werewolf/commit/d3d3b6b1397d70a0402f42f18bd896bfe46ab420))


### 🐛 Bug Fixes

* show connection lost banner immediately on browser offline event ([#259](https://github.com/AtaCanYmc/pocket-werewolf/issues/259)) ([5a3d4b3](https://github.com/AtaCanYmc/pocket-werewolf/commit/5a3d4b3229052fb100815b1b6cbbdb887c42af94))
* show the whole role card, every emoji and the right plural on phones ([#256](https://github.com/AtaCanYmc/pocket-werewolf/issues/256)) ([529d375](https://github.com/AtaCanYmc/pocket-werewolf/commit/529d37504c85cd8aa1f1dbb9f048cca358d70f28))


### 📚 Documentation

* add the English trailer to the launch kit ([#275](https://github.com/AtaCanYmc/pocket-werewolf/issues/275)) ([da0f183](https://github.com/AtaCanYmc/pocket-werewolf/commit/da0f18312367c4c726f3b94d5af1f75be583a465))
* show the game on every device in the README ([#263](https://github.com/AtaCanYmc/pocket-werewolf/issues/263)) ([e0fac4a](https://github.com/AtaCanYmc/pocket-werewolf/commit/e0fac4aa0ff5187fee98d7c63f9c5ddee65e29b5))


### 🧹 Miscellaneous Chores

* **deps-dev:** bump the build-tooling group with 3 updates ([#271](https://github.com/AtaCanYmc/pocket-werewolf/issues/271)) ([e3d5fd4](https://github.com/AtaCanYmc/pocket-werewolf/commit/e3d5fd43e3cbdd33ab531f4073dc66b2226d9908))
* **deps-dev:** bump typescript-eslint ([#267](https://github.com/AtaCanYmc/pocket-werewolf/issues/267)) ([5bad8c1](https://github.com/AtaCanYmc/pocket-werewolf/commit/5bad8c17f3086e0f52f112b108ac27714cf17391))
* **deps:** bump @supabase/supabase-js ([#262](https://github.com/AtaCanYmc/pocket-werewolf/issues/262)) ([9202687](https://github.com/AtaCanYmc/pocket-werewolf/commit/92026873dbd797fb4829ed76777e1178bce1655f))
* **deps:** bump lucide-react ([#266](https://github.com/AtaCanYmc/pocket-werewolf/issues/266)) ([1ab78ad](https://github.com/AtaCanYmc/pocket-werewolf/commit/1ab78ad963986c7fe2a91e2150ff3a59876c6383))
* repair the GitHub automation, add security headers and refresh the guides ([#261](https://github.com/AtaCanYmc/pocket-werewolf/issues/261)) ([c60b9df](https://github.com/AtaCanYmc/pocket-werewolf/commit/c60b9dfc20e00febdc9535b7e93e74e30710258f))


### 🧪 Tests

* add autonomous AI playtesting framework and launch verification reports ([#258](https://github.com/AtaCanYmc/pocket-werewolf/issues/258)) ([1a856b5](https://github.com/AtaCanYmc/pocket-werewolf/commit/1a856b574a4e79f7ed9abfb3d5a5b648737897e8))
* keep the random visitor number out of the privacy check ([#260](https://github.com/AtaCanYmc/pocket-werewolf/issues/260)) ([8b271d0](https://github.com/AtaCanYmc/pocket-werewolf/commit/8b271d02b9e5918557cf2832a5ef2cb2aefccb83))


### 👷 Continuous Integration

* leave major versions of packages to a person ([#269](https://github.com/AtaCanYmc/pocket-werewolf/issues/269)) ([9a6ae00](https://github.com/AtaCanYmc/pocket-werewolf/commit/9a6ae00cfd32bc0c802e83acda0f8b5564967a3c))

## [2.22.0](https://github.com/AtaCanYmc/pocket-werewolf/compare/pocket-werewolf-v2.21.0...pocket-werewolf-v2.22.0) (2026-12-25)


### ✨ Features

* add a house rule that gives everyone a turn to speak ([#244](https://github.com/AtaCanYmc/pocket-werewolf/issues/244)) ([01bb037](https://github.com/AtaCanYmc/pocket-werewolf/commit/01bb03718463c840867df0401c1c9f769eca869b))
* add a privacy page and show shared links in Turkish ([#231](https://github.com/AtaCanYmc/pocket-werewolf/issues/231)) ([660fa9a](https://github.com/AtaCanYmc/pocket-werewolf/commit/660fa9a17b6be3fa0e8331725f1b28e5f9b19304))
* add the trial as a house rule ([#243](https://github.com/AtaCanYmc/pocket-werewolf/issues/243)) ([9d80bbe](https://github.com/AtaCanYmc/pocket-werewolf/commit/9d80bbeddd2bd7f5449907721557989f3a49310e))
* count errors in PostHog without their text ([#248](https://github.com/AtaCanYmc/pocket-werewolf/issues/248)) ([1b70757](https://github.com/AtaCanYmc/pocket-werewolf/commit/1b70757bb7b3c431fcd7745729f4844a68134f28))
* count visits and games with PostHog ([#232](https://github.com/AtaCanYmc/pocket-werewolf/issues/232)) ([6d9cd45](https://github.com/AtaCanYmc/pocket-werewolf/commit/6d9cd453f25b0461a99d56953efa26eb89089f7a))
* fetch less often and say when the server is full ([#230](https://github.com/AtaCanYmc/pocket-werewolf/issues/230)) ([9f131ab](https://github.com/AtaCanYmc/pocket-werewolf/commit/9f131abc678bf37f3e6b4fc4dd5fcf797ff7aacd))
* give the start page a carved cover ([#240](https://github.com/AtaCanYmc/pocket-werewolf/issues/240)) ([6d007a9](https://github.com/AtaCanYmc/pocket-werewolf/commit/6d007a9d122d08be5074f7b9afe35213109b1d48))
* give the start page a desktop layout ([#236](https://github.com/AtaCanYmc/pocket-werewolf/issues/236)) ([daa6822](https://github.com/AtaCanYmc/pocket-werewolf/commit/daa6822d702dc6dcacab1a5bd30d2166a476f1c4))
* link to the privacy page where people type their name ([#249](https://github.com/AtaCanYmc/pocket-werewolf/issues/249)) ([6ed6ec5](https://github.com/AtaCanYmc/pocket-werewolf/commit/6ed6ec5f2abde74929882bcec29449511fa14b38))
* **media:** tell one game as a whodunit in the launch trailer ([#250](https://github.com/AtaCanYmc/pocket-werewolf/issues/250)) ([195965a](https://github.com/AtaCanYmc/pocket-werewolf/commit/195965adfdaaf3d5120d1611e25f5375e3530b8b))
* move the game to pocketwerewolf.com.tr ([#239](https://github.com/AtaCanYmc/pocket-werewolf/issues/239)) ([033b114](https://github.com/AtaCanYmc/pocket-werewolf/commit/033b1142ab05cffe69f2a085548e6776c4c8b9e3))
* open the game at pocketwerewolf.com.tr ([#238](https://github.com/AtaCanYmc/pocket-werewolf/issues/238)) ([481ff93](https://github.com/AtaCanYmc/pocket-werewolf/commit/481ff93a951f3feda7872080474b6a78c7829600))
* play real recordings instead of drawn sounds ([#229](https://github.com/AtaCanYmc/pocket-werewolf/issues/229)) ([1e06c4b](https://github.com/AtaCanYmc/pocket-werewolf/commit/1e06c4b16f028e5acd326ab7d8e48a693988d281))
* put a room on a TV by scanning a code ([#225](https://github.com/AtaCanYmc/pocket-werewolf/issues/225)) ([99515aa](https://github.com/AtaCanYmc/pocket-werewolf/commit/99515aabd6e4426c218ec8fa338d56ae5f013107))
* **site:** explain how to show the game on a TV ([#242](https://github.com/AtaCanYmc/pocket-werewolf/issues/242)) ([037a8ad](https://github.com/AtaCanYmc/pocket-werewolf/commit/037a8adb9185f22526b5ffcf096f0ac052113a43))
* **site:** link to the game's Instagram account ([#245](https://github.com/AtaCanYmc/pocket-werewolf/issues/245)) ([06db47c](https://github.com/AtaCanYmc/pocket-werewolf/commit/06db47c80412ceb3fe7203c4c902f41553f2e253))
* **site:** move the website to about.pocketwerewolf.com.tr ([#246](https://github.com/AtaCanYmc/pocket-werewolf/issues/246)) ([a682161](https://github.com/AtaCanYmc/pocket-werewolf/commit/a682161f17133d0f09a37f99697ef51b71310d36))


### 🐛 Bug Fixes

* copy invitations inside apps such as Instagram ([#233](https://github.com/AtaCanYmc/pocket-werewolf/issues/233)) ([41b5ca3](https://github.com/AtaCanYmc/pocket-werewolf/commit/41b5ca31335af72f5193335b0af771aa9dd4902d))
* count visits only in production builds ([#251](https://github.com/AtaCanYmc/pocket-werewolf/issues/251)) ([eb85561](https://github.com/AtaCanYmc/pocket-werewolf/commit/eb8556151e8c3794cd8504f9d1eaf3111783925b))
* deploy only when the database is ready, and count invitations ([#247](https://github.com/AtaCanYmc/pocket-werewolf/issues/247)) ([779cedd](https://github.com/AtaCanYmc/pocket-werewolf/commit/779ceddb21573448c18ac509cfb6c1779c949c71))
* keep Cloudflare from adding its analytics to the game ([#235](https://github.com/AtaCanYmc/pocket-werewolf/issues/235)) ([8848b9c](https://github.com/AtaCanYmc/pocket-werewolf/commit/8848b9cf63faca3e1961269ac179b402decf3f9b))
* stop stray timers, and keep removed players out of the lobby ([#237](https://github.com/AtaCanYmc/pocket-werewolf/issues/237)) ([1ada30c](https://github.com/AtaCanYmc/pocket-werewolf/commit/1ada30c8fd0568afc15a27802b343b04f9df2253))


### 📚 Documentation

* add a launch kit and correct a claim in the videos ([#234](https://github.com/AtaCanYmc/pocket-werewolf/issues/234)) ([2e2870c](https://github.com/AtaCanYmc/pocket-werewolf/commit/2e2870c18bc7decf3c261a4671bdc16cf70ccc5d))
* add product strategy document and link from roadmap ([#227](https://github.com/AtaCanYmc/pocket-werewolf/issues/227)) ([e09d841](https://github.com/AtaCanYmc/pocket-werewolf/commit/e09d841d325e8c3b8fba8fddf4c08bc62d5acd79))
* use the project's own contact addresses ([#241](https://github.com/AtaCanYmc/pocket-werewolf/issues/241)) ([edec85e](https://github.com/AtaCanYmc/pocket-werewolf/commit/edec85ef909dacf0f54f06fa1234d66e506d1bfb))


### 🧹 Miscellaneous Chores

* **media:** add woodcut video studio pipeline and marketing docs ([#228](https://github.com/AtaCanYmc/pocket-werewolf/issues/228)) ([3513820](https://github.com/AtaCanYmc/pocket-werewolf/commit/35138205b91fb1f6723e7786fb3d665e258b9082))

## [2.21.0](https://github.com/AtaCanYmc/pocket-werewolf/compare/pocket-werewolf-v2.20.0...pocket-werewolf-v2.21.0) (2026-12-25)


### ✨ Features

* add a guide with pictures for a server of one's own ([#220](https://github.com/AtaCanYmc/pocket-werewolf/issues/220)) ([58e5835](https://github.com/AtaCanYmc/pocket-werewolf/commit/58e5835ce8c3ff69cb2ac6ceada512ca2b8a943d))
* add cards to print and a server setup in the browser ([#215](https://github.com/AtaCanYmc/pocket-werewolf/issues/215)) ([71198e8](https://github.com/AtaCanYmc/pocket-werewolf/commit/71198e81fad36f0391465ad2719f396bcdcd4006))
* design a website for the game ([#205](https://github.com/AtaCanYmc/pocket-werewolf/issues/205)) ([1167cf5](https://github.com/AtaCanYmc/pocket-werewolf/commit/1167cf581cabae6d40d5165168fdc5b54eaf1d0b))
* give each role a page on the website ([#214](https://github.com/AtaCanYmc/pocket-werewolf/issues/214)) ([77f20d4](https://github.com/AtaCanYmc/pocket-werewolf/commit/77f20d4174f6e2750b43e4b62af727d5d9ac2fd7))
* let the dead guess the next victim and name a suspect ([#217](https://github.com/AtaCanYmc/pocket-werewolf/issues/217)) ([ae0324c](https://github.com/AtaCanYmc/pocket-werewolf/commit/ae0324c155eda47e2ac19ede530e975b2e25faa9))
* let the deck follow the number of players ([#218](https://github.com/AtaCanYmc/pocket-werewolf/issues/218)) ([d94f1c8](https://github.com/AtaCanYmc/pocket-werewolf/commit/d94f1c8b680e85f892250b9e1051f2299a5ff1af))
* move the game to its own address ([#206](https://github.com/AtaCanYmc/pocket-werewolf/issues/206)) ([0066439](https://github.com/AtaCanYmc/pocket-werewolf/commit/0066439c31a6501fff0106201275625714debbe9))
* name what is wrong with a server and link to the fix ([#212](https://github.com/AtaCanYmc/pocket-werewolf/issues/212)) ([9e9fe71](https://github.com/AtaCanYmc/pocket-werewolf/commit/9e9fe71e7ea3c9f726e48e0174adefa92b0102fa))
* say that playing needs no setup, and make hosting a copy easier ([#213](https://github.com/AtaCanYmc/pocket-werewolf/issues/213)) ([0fd9cbc](https://github.com/AtaCanYmc/pocket-werewolf/commit/0fd9cbc69fbe778bc0faba7e65c8a623c7c304ab))
* set up a server of one's own with one command ([#211](https://github.com/AtaCanYmc/pocket-werewolf/issues/211)) ([97c48fd](https://github.com/AtaCanYmc/pocket-werewolf/commit/97c48fdc321c7190b50fd8b43de990674731756f))
* show who voted for whom in earlier rounds ([#219](https://github.com/AtaCanYmc/pocket-werewolf/issues/219)) ([ba7b369](https://github.com/AtaCanYmc/pocket-werewolf/commit/ba7b36910fd44be480ed91a69e558f3c01b9df21))
* start the whole game locally with one command ([#210](https://github.com/AtaCanYmc/pocket-werewolf/issues/210)) ([5eb88bf](https://github.com/AtaCanYmc/pocket-werewolf/commit/5eb88bf53a03c4f3408d8834f2f1a4e70132029f))


### 🐛 Bug Fixes

* fit the TV page on Android TV and show the whole address ([#222](https://github.com/AtaCanYmc/pocket-werewolf/issues/222)) ([a804677](https://github.com/AtaCanYmc/pocket-werewolf/commit/a804677103ec20edd40d4f4814d9f0e593bc2558))
* keep the title of the website on two lines at every width ([#208](https://github.com/AtaCanYmc/pocket-werewolf/issues/208)) ([bcbe98b](https://github.com/AtaCanYmc/pocket-werewolf/commit/bcbe98bf0d4ce0a14e21d0cb602d09b79ebc6b2a))


### 📚 Documentation

* plan new features and an easier setup ([#209](https://github.com/AtaCanYmc/pocket-werewolf/issues/209)) ([924c2e8](https://github.com/AtaCanYmc/pocket-werewolf/commit/924c2e872ddf7bb1b16257ccc2ba1e4e2d57f4bb))
* prepare v2.21.0 ([#221](https://github.com/AtaCanYmc/pocket-werewolf/issues/221)) ([53667e3](https://github.com/AtaCanYmc/pocket-werewolf/commit/53667e330e4cecf65089c2d351058e06a3c23b15))
* rewrite the issue forms for players and add discussion forms ([#224](https://github.com/AtaCanYmc/pocket-werewolf/issues/224)) ([835873b](https://github.com/AtaCanYmc/pocket-werewolf/commit/835873b099f50919f307c3417b4128c09734c1cd))


### 🧪 Tests

* expect a draw when all wolves lie in the middle ([#207](https://github.com/AtaCanYmc/pocket-werewolf/issues/207)) ([4d292fb](https://github.com/AtaCanYmc/pocket-werewolf/commit/4d292fb79e7cc96f363454097ec55ede5b43345b))


### 👷 Continuous Integration

* deploy the game to Cloudflare as well ([#203](https://github.com/AtaCanYmc/pocket-werewolf/issues/203)) ([77f86e4](https://github.com/AtaCanYmc/pocket-werewolf/commit/77f86e42bf7bbb47371909dcac35afe492e353b4))
* keep the ports of Supabase free ([#216](https://github.com/AtaCanYmc/pocket-werewolf/issues/216)) ([7b35c1c](https://github.com/AtaCanYmc/pocket-werewolf/commit/7b35c1c43e37548ed72f4d455ab464c09456609a))

## [2.20.0](https://github.com/AtaCanYmc/pocket-werewolf/compare/pocket-werewolf-v2.19.0...pocket-werewolf-v2.20.0) (2026-12-25)


### ✨ Features

* add a last word, one set of sounds, and cards in the middle for One Night ([#200](https://github.com/AtaCanYmc/pocket-werewolf/issues/200)) ([7b7da3f](https://github.com/AtaCanYmc/pocket-werewolf/commit/7b7da3fc4ea792db0c5e33e03de6e7241107cc04))
* add a quiet first night and a second vote after a tie as house rules ([#196](https://github.com/AtaCanYmc/pocket-werewolf/issues/196)) ([bb1dc72](https://github.com/AtaCanYmc/pocket-werewolf/commit/bb1dc720568fb146c612a0698b3566ddb4b69b29))
* add quick phrases that everyone reads in their own language and bots understand ([#195](https://github.com/AtaCanYmc/pocket-werewolf/issues/195)) ([c3f06f2](https://github.com/AtaCanYmc/pocket-werewolf/commit/c3f06f2c2fe6aaa06b7e8542d0942ae6964c01bc))
* add six ready-made evenings, and let a deck link carry the rules ([#197](https://github.com/AtaCanYmc/pocket-werewolf/issues/197)) ([74ce3c3](https://github.com/AtaCanYmc/pocket-werewolf/commit/74ce3c35e6a5c5f20e805fed3bd474df328f843d))
* add the Jailer ([#185](https://github.com/AtaCanYmc/pocket-werewolf/issues/185)) ([7fc209a](https://github.com/AtaCanYmc/pocket-werewolf/commit/7fc209a0296870eec670e86b5c2318df5cc5cfdf))
* add the White Wolf ([#187](https://github.com/AtaCanYmc/pocket-werewolf/issues/187)) ([69e1c03](https://github.com/AtaCanYmc/pocket-werewolf/commit/69e1c03372a8b4c021dec5042bdbc115a7f361dc))
* ask someone with an invitation only for their name ([#193](https://github.com/AtaCanYmc/pocket-werewolf/issues/193)) ([10e1bae](https://github.com/AtaCanYmc/pocket-werewolf/commit/10e1bae623c0a23879ee935871783eea4d512d30))
* clean up every night, and forget users nobody has seen for 90 days ([#194](https://github.com/AtaCanYmc/pocket-werewolf/issues/194)) ([dfc65d4](https://github.com/AtaCanYmc/pocket-werewolf/commit/dfc65d4418969844786e5d7070610988b3f1d96b))
* let several people play on one phone ([#190](https://github.com/AtaCanYmc/pocket-werewolf/issues/190)) ([6864385](https://github.com/AtaCanYmc/pocket-werewolf/commit/6864385b8523454c184b5298f2503c2a37a5452a))
* say in the role guide how often each role wins and survives ([#199](https://github.com/AtaCanYmc/pocket-werewolf/issues/199)) ([0fdbf93](https://github.com/AtaCanYmc/pocket-werewolf/commit/0fdbf93f7812e78e6e2c7745d921805672aa542c))
* share a deck with a link ([#189](https://github.com/AtaCanYmc/pocket-werewolf/issues/189)) ([139f8eb](https://github.com/AtaCanYmc/pocket-werewolf/commit/139f8eba9166f66bd8524f65c14e9fa48b1f1279))
* show a way back when the app breaks, and report the error ([#192](https://github.com/AtaCanYmc/pocket-werewolf/issues/192)) ([d11a422](https://github.com/AtaCanYmc/pocket-werewolf/commit/d11a422ee160374a8b918e973a94cad8e2eaa3e5))
* take the record to another device with a short code ([#201](https://github.com/AtaCanYmc/pocket-werewolf/issues/201)) ([66f3f56](https://github.com/AtaCanYmc/pocket-werewolf/commit/66f3f56021b99086cecc0f20736d7b733ae5d663))


### 🐛 Bug Fixes

* keep a Hunter who dies at night from shooting a prisoner ([#188](https://github.com/AtaCanYmc/pocket-werewolf/issues/188)) ([9efaf4a](https://github.com/AtaCanYmc/pocket-werewolf/commit/9efaf4a07ec071c1a86161c93f38109a6dcf68f9))


### 📚 Documentation

* describe v2.20.0 ([#202](https://github.com/AtaCanYmc/pocket-werewolf/issues/202)) ([3c0f315](https://github.com/AtaCanYmc/pocket-werewolf/commit/3c0f315a1e6b5a6e5be245202a7772c6265d8107))


### 🧪 Tests

* run the browser tests in the engine of Safari too ([#191](https://github.com/AtaCanYmc/pocket-werewolf/issues/191)) ([a91e580](https://github.com/AtaCanYmc/pocket-werewolf/commit/a91e580c7fcebbb51321bab0d8c0f6cf6271a3e3))

## [2.19.0](https://github.com/AtaCanYmc/pocket-werewolf/compare/pocket-werewolf-v2.18.0...pocket-werewolf-v2.19.0) (2026-12-25)


### ✨ Features

* add night events ([#178](https://github.com/AtaCanYmc/pocket-werewolf/issues/178)) ([aeccd91](https://github.com/AtaCanYmc/pocket-werewolf/commit/aeccd912d6d72c4b9675d5bfdd2128b6f48c8e22))
* add the Alpha Wolf ([#181](https://github.com/AtaCanYmc/pocket-werewolf/issues/181)) ([e45ddf4](https://github.com/AtaCanYmc/pocket-werewolf/commit/e45ddf48c534c32f828e17322261575cebd088af))
* keep the score of a room over several games ([#183](https://github.com/AtaCanYmc/pocket-werewolf/issues/183)) ([c584a4c](https://github.com/AtaCanYmc/pocket-werewolf/commit/c584a4c9f4b260811d67c964116364dd28c6935b))
* replay a finished game step by step ([#180](https://github.com/AtaCanYmc/pocket-werewolf/issues/180)) ([e887be0](https://github.com/AtaCanYmc/pocket-werewolf/commit/e887be07a2d7abffd1746ba2313c02252a5bec92))
* send lost votes and night actions again ([#182](https://github.com/AtaCanYmc/pocket-werewolf/issues/182)) ([6b6398f](https://github.com/AtaCanYmc/pocket-werewolf/commit/6b6398f78082e457edcbe82ca33e638e0df92f71))
* show a room on a TV ([#176](https://github.com/AtaCanYmc/pocket-werewolf/issues/176)) ([0406d25](https://github.com/AtaCanYmc/pocket-werewolf/commit/0406d25239887c97a414452bb3c13812cab14c29))


### 🐛 Bug Fixes

* end games in which a bot Seer trusts everyone ([#179](https://github.com/AtaCanYmc/pocket-werewolf/issues/179)) ([20b9fd8](https://github.com/AtaCanYmc/pocket-werewolf/commit/20b9fd81ef36c7ae7615504553dafd344cc36a69))


### 📚 Documentation

* bring the roadmap up to date for v2.19.0 ([#184](https://github.com/AtaCanYmc/pocket-werewolf/issues/184)) ([0485841](https://github.com/AtaCanYmc/pocket-werewolf/commit/0485841bd39c979c667d5c82335dff74ebe46a3d))

## [2.18.0](https://github.com/AtaCanYmc/pocket-werewolf/compare/pocket-werewolf-v2.17.0...pocket-werewolf-v2.18.0) (2026-12-25)


### ✨ Features

* add Cupid ([#163](https://github.com/AtaCanYmc/pocket-werewolf/issues/163)) ([51dacac](https://github.com/AtaCanYmc/pocket-werewolf/commit/51dacacc334ac80e76d4ce8929079183952525f6))
* add the foundation of the woodcut design ([1d208e4](https://github.com/AtaCanYmc/pocket-werewolf/commit/1d208e41d30cf5044b4035a723d35a61ee851ce1))
* add the Serial Killer ([#173](https://github.com/AtaCanYmc/pocket-werewolf/issues/173)) ([8b69542](https://github.com/AtaCanYmc/pocket-werewolf/commit/8b69542e3772acaedb8d0ad7ff8a18af1578f901))
* bring the dialogs, the shared result and the app icon into the woodcut design ([#167](https://github.com/AtaCanYmc/pocket-werewolf/issues/167)) ([e5e0a60](https://github.com/AtaCanYmc/pocket-werewolf/commit/e5e0a60ef0b6c7a456c4fa4f7872bff1695c7b7f))
* draw a woodcut for every role ([397c5a9](https://github.com/AtaCanYmc/pocket-werewolf/commit/397c5a9f5636a70fb25cebe03dbf5a751a38471e))
* play the whole game on woodcut pages ([397c5a9](https://github.com/AtaCanYmc/pocket-werewolf/commit/397c5a9f5636a70fb25cebe03dbf5a751a38471e))
* replace the remaining emojis with cut signs ([5315d16](https://github.com/AtaCanYmc/pocket-werewolf/commit/5315d1669e7c749df791802308cf8feba56daa98))
* tell the match story with cut signs instead of emojis ([410f58c](https://github.com/AtaCanYmc/pocket-werewolf/commit/410f58ccfc8b31ac3405da44caf83c77c8999e6e))
* turn the start page into a title page in the woodcut design ([397c5a9](https://github.com/AtaCanYmc/pocket-werewolf/commit/397c5a9f5636a70fb25cebe03dbf5a751a38471e))


### 🐛 Bug Fixes

* keep dialogs clear of the notch on a phone held sideways ([#172](https://github.com/AtaCanYmc/pocket-werewolf/issues/172)) ([c56f764](https://github.com/AtaCanYmc/pocket-werewolf/commit/c56f7641a1b22cd12a88c1f1ff990be8f7c07cd1))
* keep every button on the screen in the installed app ([#171](https://github.com/AtaCanYmc/pocket-werewolf/issues/171)) ([8294572](https://github.com/AtaCanYmc/pocket-werewolf/commit/8294572d251f467ffe93990f94e81b5a7d3a8f03))
* keep every page usable with text at 200% ([#174](https://github.com/AtaCanYmc/pocket-werewolf/issues/174)) ([d06adb9](https://github.com/AtaCanYmc/pocket-werewolf/commit/d06adb938ef039886e092b9ac8250c3542d83610))
* keep long pages from scrolling past their end on small phones ([410f58c](https://github.com/AtaCanYmc/pocket-werewolf/commit/410f58ccfc8b31ac3405da44caf83c77c8999e6e))
* keep sound and vibration from revealing roles ([1d208e4](https://github.com/AtaCanYmc/pocket-werewolf/commit/1d208e41d30cf5044b4035a723d35a61ee851ce1))
* keep the role out of the page until its owner turns the card ([397c5a9](https://github.com/AtaCanYmc/pocket-werewolf/commit/397c5a9f5636a70fb25cebe03dbf5a751a38471e))
* never cut off the name of a player to choose ([5315d16](https://github.com/AtaCanYmc/pocket-werewolf/commit/5315d1669e7c749df791802308cf8feba56daa98))
* show a vote as cast only once the database has accepted it ([397c5a9](https://github.com/AtaCanYmc/pocket-werewolf/commit/397c5a9f5636a70fb25cebe03dbf5a751a38471e))


### ⚡ Performance Improvements

* stop downloading unused role pictures ([1d208e4](https://github.com/AtaCanYmc/pocket-werewolf/commit/1d208e41d30cf5044b4035a723d35a61ee851ce1))


### 📚 Documentation

* bring the roadmaps up to date for v2.18.0 ([#175](https://github.com/AtaCanYmc/pocket-werewolf/issues/175)) ([9fb0f98](https://github.com/AtaCanYmc/pocket-werewolf/commit/9fb0f987fbf8153fad525a4ef4b33ebbc00e69bc))


### 🧪 Tests

* play all 17 roles on their pages ([#170](https://github.com/AtaCanYmc/pocket-werewolf/issues/170)) ([14fc7f5](https://github.com/AtaCanYmc/pocket-werewolf/commit/14fc7f5b12db2ed0d5f520e3c1e3d56670e9c817))

## [2.17.0](https://github.com/AtaCanYmc/pocket-werewolf/compare/pocket-werewolf-v2.16.0...pocket-werewolf-v2.17.0) (2026-12-24)


### ✨ Features

* add a narrator that reads the game aloud ([#132](https://github.com/AtaCanYmc/pocket-werewolf/issues/132)) ([c904f7a](https://github.com/AtaCanYmc/pocket-werewolf/commit/c904f7af9aec9e01a56a444994c533b0bcab04e6))
* add a result card to share after a game ([#133](https://github.com/AtaCanYmc/pocket-werewolf/issues/133)) ([b0d8bb3](https://github.com/AtaCanYmc/pocket-werewolf/commit/b0d8bb3c3dca7df15c4d059193aeadb256012d7b))
* add hard bots that weigh Seer claims ([#161](https://github.com/AtaCanYmc/pocket-werewolf/issues/161)) ([f8351c1](https://github.com/AtaCanYmc/pocket-werewolf/commit/f8351c1dbcf4e9ed6746868ee3b6e5d284aaa3c5))
* add the Bodyguard and the Mayor ([#131](https://github.com/AtaCanYmc/pocket-werewolf/issues/131)) ([97496d8](https://github.com/AtaCanYmc/pocket-werewolf/commit/97496d88c1db5883094b61564eb250276c076603))
* add the Medium ([#154](https://github.com/AtaCanYmc/pocket-werewolf/issues/154)) ([7de9cd1](https://github.com/AtaCanYmc/pocket-werewolf/commit/7de9cd1ec8f18ad20f206e22f2cf7f085f1da5ae))
* add the Shadow Wolf ([#152](https://github.com/AtaCanYmc/pocket-werewolf/issues/152)) ([84d3b14](https://github.com/AtaCanYmc/pocket-werewolf/commit/84d3b14f60110f7b6e6718019aa0216cfba8b26a))
* add the Survivor ([#144](https://github.com/AtaCanYmc/pocket-werewolf/issues/144)) ([dcd36ba](https://github.com/AtaCanYmc/pocket-werewolf/commit/dcd36bae7ce42609ea39f9835d1bf2ac3ae343b7))
* add village events that change the daily vote ([#156](https://github.com/AtaCanYmc/pocket-werewolf/issues/156)) ([2b8953d](https://github.com/AtaCanYmc/pocket-werewolf/commit/2b8953d7e2cde472357cf10b6b3f7598ba02921e))
* give awards after a game ([#140](https://github.com/AtaCanYmc/pocket-werewolf/issues/140)) ([12c6a69](https://github.com/AtaCanYmc/pocket-werewolf/commit/12c6a694daaefa42aba74b4c2ab9c523ca17230c))
* judge One Night decks too ([#148](https://github.com/AtaCanYmc/pocket-werewolf/issues/148)) ([aaf1501](https://github.com/AtaCanYmc/pocket-werewolf/commit/aaf15012e5870bea1de2089d72029d06bde66f3d))
* keep a personal record with badges ([#136](https://github.com/AtaCanYmc/pocket-werewolf/issues/136)) ([d1d1a10](https://github.com/AtaCanYmc/pocket-werewolf/commit/d1d1a10f09ab0387016596031921b0f80442e381))
* keep players the host removed out of the room ([#128](https://github.com/AtaCanYmc/pocket-werewolf/issues/128)) ([b704ed0](https://github.com/AtaCanYmc/pocket-werewolf/commit/b704ed07a8581ed10940ae1c7572c023f4fedaca))
* let bots talk during the day ([#149](https://github.com/AtaCanYmc/pocket-werewolf/issues/149)) ([b88b95b](https://github.com/AtaCanYmc/pocket-werewolf/commit/b88b95ba94338d166df4f6efc6b475f64e3fa837))
* let late arrivals watch a running game ([#130](https://github.com/AtaCanYmc/pocket-werewolf/issues/130)) ([70dee60](https://github.com/AtaCanYmc/pocket-werewolf/commit/70dee60f3f39ee8ae129d73bbe7f36ae6f33e347))
* let players keep private notes during a game ([#134](https://github.com/AtaCanYmc/pocket-werewolf/issues/134)) ([a6dae57](https://github.com/AtaCanYmc/pocket-werewolf/commit/a6dae5700f6e468980f9d021290fc87c31168238))
* let the host set the time of each phase ([#155](https://github.com/AtaCanYmc/pocket-werewolf/issues/155)) ([cbf38a5](https://github.com/AtaCanYmc/pocket-werewolf/commit/cbf38a55ac5c92c98d5cb2bdfa53020f303cc21b))
* make dialogs and controls work with a keyboard and a screen reader ([#135](https://github.com/AtaCanYmc/pocket-werewolf/issues/135)) ([a50960e](https://github.com/AtaCanYmc/pocket-werewolf/commit/a50960edffbd6dd4c1b644f429c8b44071580c53))
* name the rule of the day in the match summary ([#159](https://github.com/AtaCanYmc/pocket-werewolf/issues/159)) ([2a58ed4](https://github.com/AtaCanYmc/pocket-werewolf/commit/2a58ed4cf41bfa446937dd995200f9e69cb862c2))
* poll less often in hidden tabs and while the server is away ([#141](https://github.com/AtaCanYmc/pocket-werewolf/issues/141)) ([6c8c69f](https://github.com/AtaCanYmc/pocket-werewolf/commit/6c8c69f160df5e162d66ad9f5d699fe091ea5593))
* save decks for the next room ([#151](https://github.com/AtaCanYmc/pocket-werewolf/issues/151)) ([e184f26](https://github.com/AtaCanYmc/pocket-werewolf/commit/e184f263a574ebe305e79025ef731e9d1167e0a9))
* show in the lobby whether a deck is balanced ([#139](https://github.com/AtaCanYmc/pocket-werewolf/issues/139)) ([870dbb9](https://github.com/AtaCanYmc/pocket-werewolf/commit/870dbb91d4c43366e6f027e7a0b044eded08731b))
* show the phase in the browser tab ([#160](https://github.com/AtaCanYmc/pocket-werewolf/issues/160)) ([62f9da3](https://github.com/AtaCanYmc/pocket-werewolf/commit/62f9da3ba1e22d9128484609514d646f70cca24e))
* show who voted for whom after the game ([#157](https://github.com/AtaCanYmc/pocket-werewolf/issues/157)) ([6d6bd41](https://github.com/AtaCanYmc/pocket-werewolf/commit/6d6bd4178d81f87e74238092e5a881f59124849a))


### 🐛 Bug Fixes

* do not reload for an update in the middle of a game ([#150](https://github.com/AtaCanYmc/pocket-werewolf/issues/150)) ([3227178](https://github.com/AtaCanYmc/pocket-werewolf/commit/32271785055b6cf7c7629f1b7bc4938be8b072e8))
* replace a lost host without Realtime ([#153](https://github.com/AtaCanYmc/pocket-werewolf/issues/153)) ([6a37d37](https://github.com/AtaCanYmc/pocket-werewolf/commit/6a37d37eba5e55a1e68a078cc3a4685a1c4393bd))
* show messages above an open dialog ([#143](https://github.com/AtaCanYmc/pocket-werewolf/issues/143)) ([30f0738](https://github.com/AtaCanYmc/pocket-werewolf/commit/30f0738312232c6e3b6a31dd6d3be4569a58c130))
* stop bots from repeating a tied vote forever ([#137](https://github.com/AtaCanYmc/pocket-werewolf/issues/137)) ([7b36e2e](https://github.com/AtaCanYmc/pocket-werewolf/commit/7b36e2e83057c06c3b44ee37e35fcec8aeac3024))


### ⚡ Performance Improvements

* start with only the language in use ([#146](https://github.com/AtaCanYmc/pocket-werewolf/issues/146)) ([41f003a](https://github.com/AtaCanYmc/pocket-werewolf/commit/41f003a1384978e92d95ac632cc27b5b17e899d2))


### 📚 Documentation

* bring the roadmap and llms.txt up to v2.17.0 ([#162](https://github.com/AtaCanYmc/pocket-werewolf/issues/162)) ([af0a57b](https://github.com/AtaCanYmc/pocket-werewolf/commit/af0a57b81d4daddbf6abd05158244f8493aa7b68))
* refresh the README screenshots ([#142](https://github.com/AtaCanYmc/pocket-werewolf/issues/142)) ([4b8b03d](https://github.com/AtaCanYmc/pocket-werewolf/commit/4b8b03dcaef0142f77ab1ee141e6d4235d4b8374))


### 🧪 Tests

* check in a browser that an update waits for the game ([#158](https://github.com/AtaCanYmc/pocket-werewolf/issues/158)) ([41658a8](https://github.com/AtaCanYmc/pocket-werewolf/commit/41658a84f65155e016cabe66d88c8f8eb337afe0))
* play a whole game in two browsers in CI ([#147](https://github.com/AtaCanYmc/pocket-werewolf/issues/147)) ([32b97e8](https://github.com/AtaCanYmc/pocket-werewolf/commit/32b97e80323bc5ff89ad0eba1fd165c4e235224a))
* play random games and check every rule after each move ([#145](https://github.com/AtaCanYmc/pocket-werewolf/issues/145)) ([f60ad64](https://github.com/AtaCanYmc/pocket-werewolf/commit/f60ad646f4564b06fb0fcaab0e5edd655a5279e6))


### 👷 Continuous Integration

* stop pull requests from cancelling each other's checks ([#138](https://github.com/AtaCanYmc/pocket-werewolf/issues/138)) ([5be55b3](https://github.com/AtaCanYmc/pocket-werewolf/commit/5be55b3dff19fa88b8be43773daea4ac0161233f))

## [2.16.0](https://github.com/AtaCanYmc/pocket-werewolf/compare/pocket-werewolf-v2.15.0...pocket-werewolf-v2.16.0) (2026-12-24)


### ✨ Features

* add a practice game that explains itself ([#125](https://github.com/AtaCanYmc/pocket-werewolf/issues/125)) ([5e86833](https://github.com/AtaCanYmc/pocket-werewolf/commit/5e868337086c8cbc76cce5740f80e92b24e29c94))


### 🐛 Bug Fixes

* go back to Tailwind 3 so that the app builds ([#127](https://github.com/AtaCanYmc/pocket-werewolf/issues/127)) ([686ef7e](https://github.com/AtaCanYmc/pocket-werewolf/commit/686ef7e8efa26e61ccac15ee66be3335de380ed4))

## [2.15.0](https://github.com/AtaCanYmc/pocket-werewolf/compare/pocket-werewolf-v2.14.0...pocket-werewolf-v2.15.0) (2026-12-24)


### ✨ Features

* add room passwords ([#123](https://github.com/AtaCanYmc/pocket-werewolf/issues/123)) ([92cffdb](https://github.com/AtaCanYmc/pocket-werewolf/commit/92cffdbc69faea17b02f8806163c8e3c84b537a1))

## [2.14.0](https://github.com/AtaCanYmc/pocket-werewolf/compare/pocket-werewolf-v2.13.0...pocket-werewolf-v2.14.0) (2026-12-24)


### ✨ Features

* let a bot take over from a player who leaves or is away ([#120](https://github.com/AtaCanYmc/pocket-werewolf/issues/120)) ([ee7913e](https://github.com/AtaCanYmc/pocket-werewolf/commit/ee7913e921e667638e78712295327e5d00ca4434))


### 🐛 Bug Fixes

* keep a Witch's potion and offer to replace a dead Hunter ([#122](https://github.com/AtaCanYmc/pocket-werewolf/issues/122)) ([e888f80](https://github.com/AtaCanYmc/pocket-werewolf/commit/e888f80cf47391c5c7d333fc9d198b2b338c2682))

## [2.13.0](https://github.com/AtaCanYmc/pocket-werewolf/compare/pocket-werewolf-v2.12.0...pocket-werewolf-v2.13.0) (2026-12-24)


### ✨ Features

* add One Night mode ([#118](https://github.com/AtaCanYmc/pocket-werewolf/issues/118)) ([c5e377e](https://github.com/AtaCanYmc/pocket-werewolf/commit/c5e377e7a282faaafc7f102d1c0d1b450c67400f))

## [2.12.0](https://github.com/AtaCanYmc/pocket-werewolf/compare/pocket-werewolf-v2.11.0...pocket-werewolf-v2.12.0) (2026-12-24)


### ✨ Features

* add the Jester, who wins alone when executed ([#115](https://github.com/AtaCanYmc/pocket-werewolf/issues/115)) ([bf466ed](https://github.com/AtaCanYmc/pocket-werewolf/commit/bf466edb6ec13171ec0b18ef13981ccd56611d92))


### 📚 Documentation

* bring the documentation up to date for v2.12.0 ([#117](https://github.com/AtaCanYmc/pocket-werewolf/issues/117)) ([499db55](https://github.com/AtaCanYmc/pocket-werewolf/commit/499db55d4bc9ae616db912ce44276646ab40b378))

## [2.11.0](https://github.com/AtaCanYmc/pocket-werewolf/compare/pocket-werewolf-v2.10.0...pocket-werewolf-v2.11.0) (2026-12-24)


### ✨ Features

* balance the 6 and 10 player decks ([#114](https://github.com/AtaCanYmc/pocket-werewolf/issues/114)) ([801687a](https://github.com/AtaCanYmc/pocket-werewolf/commit/801687a0be4fdaf02d8be8eca41f771528817555))
* let bots learn from earlier votes ([#112](https://github.com/AtaCanYmc/pocket-werewolf/issues/112)) ([0f4b0ee](https://github.com/AtaCanYmc/pocket-werewolf/commit/0f4b0ee000af9f97cbc6ed0b35ca65cb38652bf1))

## [2.10.0](https://github.com/AtaCanYmc/pocket-werewolf/compare/pocket-werewolf-v2.9.0...pocket-werewolf-v2.10.0) (2026-12-24)


### ✨ Features

* fill empty seats with bots ([#110](https://github.com/AtaCanYmc/pocket-werewolf/issues/110)) ([be19025](https://github.com/AtaCanYmc/pocket-werewolf/commit/be19025907dfcbfc1dba715795256922c249cf3a))

## [2.9.0](https://github.com/AtaCanYmc/pocket-werewolf/compare/pocket-werewolf-v2.8.0...pocket-werewolf-v2.9.0) (2026-12-24)


### ✨ Features

* add a rematch button and a match summary ([#107](https://github.com/AtaCanYmc/pocket-werewolf/issues/107)) ([e19b122](https://github.com/AtaCanYmc/pocket-werewolf/commit/e19b122a8789411c415767d8f9556ba4b65378e7))
* add versioned database migrations ([#101](https://github.com/AtaCanYmc/pocket-werewolf/issues/101)) ([e44360b](https://github.com/AtaCanYmc/pocket-werewolf/commit/e44360b7cd2c43ff1fddfe31906c522032df3b72))
* create and join rooms through database functions ([#93](https://github.com/AtaCanYmc/pocket-werewolf/issues/93)) ([4abd31e](https://github.com/AtaCanYmc/pocket-werewolf/commit/4abd31e190ccf8a7cf8a26779369052a5b1b0d99))
* give every phone the same phase timer ([#103](https://github.com/AtaCanYmc/pocket-werewolf/issues/103)) ([e5b8251](https://github.com/AtaCanYmc/pocket-werewolf/commit/e5b82510586908c2d19346f847dedef04be417d1))
* give the Sorceress her night action ([#98](https://github.com/AtaCanYmc/pocket-werewolf/issues/98)) ([4a948e3](https://github.com/AtaCanYmc/pocket-werewolf/commit/4a948e3f242b2e19e2c28c6e0a93db901ba5a9e6))
* limit how often one user can create rooms, act and chat ([#108](https://github.com/AtaCanYmc/pocket-werewolf/issues/108)) ([3ccb0b0](https://github.com/AtaCanYmc/pocket-werewolf/commit/3ccb0b0ce274df212bea1e237afca65d29442cc7))
* redesign the landing page and refresh the docs ([#92](https://github.com/AtaCanYmc/pocket-werewolf/issues/92)) ([b212d34](https://github.com/AtaCanYmc/pocket-werewolf/commit/b212d34587c47dd50efd80c9dc21a7d4958cc712))
* return to the game after a reload or lost connection ([#106](https://github.com/AtaCanYmc/pocket-werewolf/issues/106)) ([e16a006](https://github.com/AtaCanYmc/pocket-werewolf/commit/e16a0065623fda4556bcf95ceaf537c6c73ed8bc))
* show each player only what they may know ([#100](https://github.com/AtaCanYmc/pocket-werewolf/issues/100)) ([f667dff](https://github.com/AtaCanYmc/pocket-werewolf/commit/f667dfff43b4d3babfe7cd8974c8455ac2df5ea0))
* show game events and errors in the player's language ([#105](https://github.com/AtaCanYmc/pocket-werewolf/issues/105)) ([eada79a](https://github.com/AtaCanYmc/pocket-werewolf/commit/eada79a19033c7bfa582d9122ae4b0aa909738de))
* sign players in anonymously and run the game rules in the database ([#97](https://github.com/AtaCanYmc/pocket-werewolf/issues/97)) ([11fdf77](https://github.com/AtaCanYmc/pocket-werewolf/commit/11fdf7757d0904fb782533af86210efecae9a9b8))
* update ROADMAP with strategic direction, milestone details, and security hardening plans ([5ee33ca](https://github.com/AtaCanYmc/pocket-werewolf/commit/5ee33ca84f995f3bc3006c8bb633f80839740015))


### 🐛 Bug Fixes

* **deps:** pin typescript to ^6.0.3 for typescript-eslint compatibility ([07b99f2](https://github.com/AtaCanYmc/pocket-werewolf/commit/07b99f2520cdc360f3927ac1532a82e19272498c))
* make every screen readable in the light theme ([#104](https://github.com/AtaCanYmc/pocket-werewolf/issues/104)) ([884ccbd](https://github.com/AtaCanYmc/pocket-werewolf/commit/884ccbd64e52170cea90a00d8d8862d122601897))


### 📚 Documentation

* add CLAUDE.md and correct stale agent instructions ([#87](https://github.com/AtaCanYmc/pocket-werewolf/issues/87)) ([0661b46](https://github.com/AtaCanYmc/pocket-werewolf/commit/0661b4608846abec7db2fd4454c584f38dfb8d13))


### 🧪 Tests

* give the migration checks time on slow CI runners ([#102](https://github.com/AtaCanYmc/pocket-werewolf/issues/102)) ([518f0d1](https://github.com/AtaCanYmc/pocket-werewolf/commit/518f0d1deebba21eb72204ee0b00792b18e9eea7))
* run the security tests on a real Supabase in CI ([#109](https://github.com/AtaCanYmc/pocket-werewolf/issues/109)) ([3071abe](https://github.com/AtaCanYmc/pocket-werewolf/commit/3071abe05f5bd5053359569eb7178d6872ab3ed1))

## [2.8.0](https://github.com/AtaCanYmc/pocket-werewolf/compare/pocket-werewolf-v2.7.0...pocket-werewolf-v2.8.0) (2026-12-06)


### ✨ Features

* add automatic host migration on disconnect and localize SettingsModal sound controls ([2d29b49](https://github.com/AtaCanYmc/pocket-werewolf/commit/2d29b494efa2e04e3995ddbf40cda7322ac8b8c6))
* add Supabase quick setup section to Home landing page ([88dcb9d](https://github.com/AtaCanYmc/pocket-werewolf/commit/88dcb9d452cadd2e834dc29d11c5cd769544714f))
* add Supabase test connection button with latency feedback ([77c3b6b](https://github.com/AtaCanYmc/pocket-werewolf/commit/77c3b6b967e854cfe13457254c937f4c5a6c3da4))
* isolate ghost/werewolf chat, enforce witch potion limits, awaken dream wolf, and show minion wolves ([a26e766](https://github.com/AtaCanYmc/pocket-werewolf/commit/a26e76646497b93e652a5dbc5303e9d5dfa08f21))
* streamline Supabase setup with 1-click SQL copy, schema detection, and shareable setup links ([1ffa980](https://github.com/AtaCanYmc/pocket-werewolf/commit/1ffa9800dcf1938a07358fafd6e488b5e1f77012))
* update README with demo trailer link and add brag launch video outputs to .gitignore ([a4d118d](https://github.com/AtaCanYmc/pocket-werewolf/commit/a4d118d85bc6c407b8b79ba32a4304c8c98c5850))
* upgrade Home into editorial anti-slop landing page ([93372b8](https://github.com/AtaCanYmc/pocket-werewolf/commit/93372b8c23be0a32ebe677d90426d4ad273ba557))


### 📚 Documentation

* align architecture, roadmap, roles, and guides with v2.7.0 codebase ([7712628](https://github.com/AtaCanYmc/pocket-werewolf/commit/7712628b40b13c3def59e1f1ed54e538eb75d4df))
* upgrade architecture and state machine diagrams to editorial SVGs ([9873779](https://github.com/AtaCanYmc/pocket-werewolf/commit/98737798ccf1425be4d2655142540f70d65fb66a))

## [2.7.0](https://github.com/AtaCanYmc/pocket-werewolf/compare/pocket-werewolf-v2.6.1...pocket-werewolf-v2.7.0) (2026-11-30)


### ✨ Features

* **dependabot:** configure auto-merge for minor and patch updates, and group dependencies ([1862588](https://github.com/AtaCanYmc/pocket-werewolf/commit/1862588a3bcc6f4821efb8257c4d61faae2a2e81))
* **web:** modernize scrollbars, color-scheme meta sync, and form autofill ([61781c3](https://github.com/AtaCanYmc/pocket-werewolf/commit/61781c33cf1718f3c0d730d012418c5b39f9b599))


### 🐛 Bug Fixes

* **antislop:** resolve accessibility affordances, viewport zoom and localization copy ([5fa1ca3](https://github.com/AtaCanYmc/pocket-werewolf/commit/5fa1ca3faf3a118478d26327e60fdda80ddde4ff))
* **security:** patch dependency CVEs, harden PostgreSQL functions and sanitize credentials ([bcee917](https://github.com/AtaCanYmc/pocket-werewolf/commit/bcee9178365dd02b2ee89b3be3eabd466be3cdbc))


### 📚 Documentation

* add AGENTS and copilot instructions for project setup and architecture ([c3c8de1](https://github.com/AtaCanYmc/pocket-werewolf/commit/c3c8de1966e065a15f1269819c53cfec8e417c27))
* establish production governance and anti-slop documentation ([dc12662](https://github.com/AtaCanYmc/pocket-werewolf/commit/dc12662af5a8ba66ef79a526862316b8a03a1c02))


### 🧹 Miscellaneous Chores

* **deps:** update glob to v14.0.2 and remove deprecated dependencies ([c91bb28](https://github.com/AtaCanYmc/pocket-werewolf/commit/c91bb2897ec17bdeb408b68ab5ecb1680f265111))
* **deps:** update minimatch to v11.0.9 and add glob override ([f1c21b1](https://github.com/AtaCanYmc/pocket-werewolf/commit/f1c21b15aaa910d1cf117e2f771001f08bc11cb4))
* enforce strict checks and align documentation ([#60](https://github.com/AtaCanYmc/pocket-werewolf/issues/60)) ([120598e](https://github.com/AtaCanYmc/pocket-werewolf/commit/120598e0b00df9d798e6b92b5fec575a256f7f25))
* ignore anti-slop reports and remove from remote ([97c31a1](https://github.com/AtaCanYmc/pocket-werewolf/commit/97c31a1b3aa7881471f49ee6c7f85c01c49b1675))

## [2.6.1](https://github.com/AtaCanYmc/pocket-werewolf/compare/pocket-werewolf-v2.6.0...pocket-werewolf-v2.6.1) (2026-09-10)


### 🐛 Bug Fixes

* match Vite manual chunk package roots ([562c5a5](https://github.com/AtaCanYmc/pocket-werewolf/commit/562c5a578b225546b33d1bc4acf979784df41690))
* preserve deep import chunk matching ([7ce0f81](https://github.com/AtaCanYmc/pocket-werewolf/commit/7ce0f81d6e0827f0083f85d6404a885da8169344))

## [2.6.0](https://github.com/AtaCanYmc/pocket-werewolf/compare/pocket-werewolf-v2.5.0...pocket-werewolf-v2.6.0) (2026-08-30)


### ✨ Features

* **docs:** add humans.txt, llms.txt, robots.txt, security.txt, and sitemap.xml for project documentation and SEO ([adfe45c](https://github.com/AtaCanYmc/pocket-werewolf/commit/adfe45c4b127a86bbcee0ec095fa6538ca1ebe71))
* **Header:** update role guide button for mobile compatibility and adjust icon size ([d00da4e](https://github.com/AtaCanYmc/pocket-werewolf/commit/d00da4e245fb0c992d3e09c4807dcd426724cd69))
* **Home:** add guide button for easy access to role and rules information ([53fe8c9](https://github.com/AtaCanYmc/pocket-werewolf/commit/53fe8c95124e1e499924bdc1f5db9fbe74a2ca53))
* **icons:** update icons ([1749db0](https://github.com/AtaCanYmc/pocket-werewolf/commit/1749db05bbf1b116a7af7c9768a4482629580bb9))
* **manifest:** add web app manifest and update favicon links ([e7618ff](https://github.com/AtaCanYmc/pocket-werewolf/commit/e7618ffab775e21bf22da52be91d37df175194f4))
* **PwaGuideModal:** add PWA installation guide modal and integrate with Home component ([35e99a8](https://github.com/AtaCanYmc/pocket-werewolf/commit/35e99a82d53c93567f81724bcae202c627a0edd4))
* **PwaGuideModal:** update icon path to use getAssetPath for improved asset management ([6d8d939](https://github.com/AtaCanYmc/pocket-werewolf/commit/6d8d939fa8f4818509a95d86c32e3cf47f17d478))
* **RoleGuideModal:** enhance role filtering with search functionality and improve mobile layout ([f7f8bc2](https://github.com/AtaCanYmc/pocket-werewolf/commit/f7f8bc2c2c173e8c06e143768dc4c13581586c46))

## [2.5.0](https://github.com/AtaCanYmc/pocket-werewolf/compare/pocket-werewolf-v2.4.0...pocket-werewolf-v2.5.0) (2026-08-30)


### ✨ Features

* **CardFlip:** replace fallback icons with role images for improved visual representation ([8968caa](https://github.com/AtaCanYmc/pocket-werewolf/commit/8968caaf6a0a25e1f78dd23e0ebf43d0868be31a))
* **Header:** add icon imports for volume control and settings ([6f3d59e](https://github.com/AtaCanYmc/pocket-werewolf/commit/6f3d59e24948d0d60c0884d15be0c3b48ca7dc02))
* **roles:** refactor role image paths to use dynamic asset resolution ([a6ef8fb](https://github.com/AtaCanYmc/pocket-werewolf/commit/a6ef8fb6df6e9a59856653397bd026b860dbd943))
* **visuals:** replace emoji placeholders with role images for enhanced visual clarity ([55631f2](https://github.com/AtaCanYmc/pocket-werewolf/commit/55631f2d1b7a26d3ad6cdbf810b8aadee8696734))


### 💄 Styles

* **images:** update role images ([481ab1b](https://github.com/AtaCanYmc/pocket-werewolf/commit/481ab1b6fd412c2eeb489a8942d558f3f0dff46f))
* **RoleGuideModal:** update image container styles for improved aesthetics and consistency ([b11f7d4](https://github.com/AtaCanYmc/pocket-werewolf/commit/b11f7d4dcfea80080b97c8a22160880b3e2908cc))

## [2.4.0](https://github.com/AtaCanYmc/pocket-werewolf/compare/pocket-werewolf-v2.3.0...pocket-werewolf-v2.4.0) (2026-08-30)


### ✨ Features

* **ci:** add unit and integration tests to CI pipeline; introduce logger and toast context ([ce450cd](https://github.com/AtaCanYmc/pocket-werewolf/commit/ce450cd2178adca00463dd9e35e2f4b4cc334e8a))
* **docs:** add developer guide and local environment setup; enhance component documentation ([6c90001](https://github.com/AtaCanYmc/pocket-werewolf/commit/6c900017c71f567f33ad472bc863c40df9bb853a))
* **haptics:** implement haptic feedback for game interactions; update UI styles for consistency ([d2c4b91](https://github.com/AtaCanYmc/pocket-werewolf/commit/d2c4b918b767a970bebacd567c765f02a12c2884))


### 💄 Styles

* **Home:** improve label and input text colors for better accessibility and consistency ([cd79d86](https://github.com/AtaCanYmc/pocket-werewolf/commit/cd79d86b7ff2c70fada2bc5a7aba45fb33949fa2))


### 🧹 Miscellaneous Chores

* **deps:** update react and react-dom to version 19.2.8 ([04838a8](https://github.com/AtaCanYmc/pocket-werewolf/commit/04838a84c0dc10956d0d284d47b454d19f3c5ff4))

## [2.3.0](https://github.com/AtaCanYmc/pocket-werewolf/compare/pocket-werewolf-v2.2.0...pocket-werewolf-v2.3.0) (2026-08-28)


### ✨ Features

* **chat:** implement real-time town square chat and reactions for day discussion and trial phases ([0eff388](https://github.com/AtaCanYmc/pocket-werewolf/commit/0eff3880f5f4bad3557e3712b0b595003f456dc1))
* **database:** add automated 02:00 AM daily game logs and stale rooms cleanup procedure ([9f30b07](https://github.com/AtaCanYmc/pocket-werewolf/commit/9f30b07bbacf64d343ad81e93966dd6a39bfbebb))
* **gameplay:** enable night action roles to pass/skip their action during the night ([fba295d](https://github.com/AtaCanYmc/pocket-werewolf/commit/fba295d4c05890db8e60ebc1be6a518db9e896a5))
* **voting:** lock lynch execution until every living player has cast their vote ([80de918](https://github.com/AtaCanYmc/pocket-werewolf/commit/80de918a3a8fd5c812cc13d7b3867ed5aceddc00))


### 🐛 Bug Fixes

* **chat:** prevent TownChat from scrolling the entire browser window down on mobile ([47a0077](https://github.com/AtaCanYmc/pocket-werewolf/commit/47a00771eed9f0b985c7b9b9bf2de07ae4f54051))
* **errors:** gracefully detect and handle Supabase HTTP 410 Gone / paused project status ([0972214](https://github.com/AtaCanYmc/pocket-werewolf/commit/09722144ecff98f51f9240c96a264fe9c3f2a3e0))
* **gameplay:** count werewolf pass action (target_id null) as completed in checkNightActionsStatus ([7393583](https://github.com/AtaCanYmc/pocket-werewolf/commit/7393583adebb04db63e8db463305b998d15971b1))
* **i18n:** complete all missing translation keys across EN, TR, FR, and DE dictionaries ([e1ac87b](https://github.com/AtaCanYmc/pocket-werewolf/commit/e1ac87ba707ab221096ffc4b2dd0ac99c856c71c))
* **layout:** compact mobile top bar header to prevent horizontal overflow on small screens ([c6384bd](https://github.com/AtaCanYmc/pocket-werewolf/commit/c6384bd95291fc53e013ef9890c4a9116455174e))
* **responsive:** enhance mobile and desktop viewport layouts, dynamic heights, and safe area fitting ([3a8763c](https://github.com/AtaCanYmc/pocket-werewolf/commit/3a8763cf751eddd87b784377c52f0e829ce99613))
* **security:** mask SUPABASE PROJECT URL field with visibility toggle in settings modal ([bff8edd](https://github.com/AtaCanYmc/pocket-werewolf/commit/bff8eddfb045905c612ba7ab9c30c986aa506e13))
* **sync:** implement instant optimistic UI updates and background heartbeat sync for zero-latency player state ([23c8567](https://github.com/AtaCanYmc/pocket-werewolf/commit/23c8567ef07ab7c0002f8a25791db392456f4dc9))
* **ui:** eliminate text concatenation collisions, fix mobile header layouts, and enhance responsive spacing ([36f44cc](https://github.com/AtaCanYmc/pocket-werewolf/commit/36f44cce49ea9ab0d683dc97e5a925195f21daf0))

## [2.2.0](https://github.com/AtaCanYmc/pocket-werewolf/compare/pocket-werewolf-v2.1.0...pocket-werewolf-v2.2.0) (2026-08-28)


### ✨ Features

* **deploy:** configure Vercel SPA routing, PWA caching, and add 1-click self-hosting guide ([508179f](https://github.com/AtaCanYmc/pocket-werewolf/commit/508179f069fbfecbb5800f620cfb4791168ae60b))
* **gameplay:** add Dream Math Minigame for sleeping villagers during night phase ([d68586e](https://github.com/AtaCanYmc/pocket-werewolf/commit/d68586e883c5f967ce1a29ed9ba37232c9ff14f4))
* **gameplay:** prevent host from advancing to dawn until all active night roles submit actions ([23af8ce](https://github.com/AtaCanYmc/pocket-werewolf/commit/23af8ce51dd4afd0efcac554e8d1d4216fa37089))
* **lifecycle:** implement 3-tier automated stale rooms cleanup and host disband purge ([2e00a76](https://github.com/AtaCanYmc/pocket-werewolf/commit/2e00a76633724d6ae89f27e34b2fde6fc7588016))
* **security:** add VITE_ADMIN_PASSWORD configuration to restrict room creation ([654ade9](https://github.com/AtaCanYmc/pocket-werewolf/commit/654ade942999242977bdab1f06a24a63e1df0564))
* **security:** control and verify admin room creation password dynamically in Supabase ([4613221](https://github.com/AtaCanYmc/pocket-werewolf/commit/461322113be4cf70f49d3208b30f2313dac05653))
* **share:** add instant QR code generator for room invitation ([a2ceaa3](https://github.com/AtaCanYmc/pocket-werewolf/commit/a2ceaa31a9ac090be9b4f2e3a7db0675c8ece63c))
* **voting:** allow casting blank/skip vote during town execution trial ([7c1c45c](https://github.com/AtaCanYmc/pocket-werewolf/commit/7c1c45c842eec6587c1925fd81e1cdd796518814))


### 📚 Documentation

* **readme:** add comprehensive Frequently Asked Questions (FAQ) section ([262e3ed](https://github.com/AtaCanYmc/pocket-werewolf/commit/262e3ed7769e9d1e30b834f8125fd3dd5dc3aadc))


### ♻️ Code Refactoring

* **security:** remove redundant VITE_ADMIN_PASSWORD env var in favor of pure Supabase RPC ([1f00110](https://github.com/AtaCanYmc/pocket-werewolf/commit/1f001101923c86c1e0015c13adcb807983927505))


### 👷 Continuous Integration

* **github-pages:** pass repository secrets and variables into Vite production build ([811ce7e](https://github.com/AtaCanYmc/pocket-werewolf/commit/811ce7e18f0c12a9c71cf76a1ef7a328dd5478af))

## [2.1.0](https://github.com/AtaCanYmc/pocket-werewolf/compare/pocket-werewolf-v2.0.0...pocket-werewolf-v2.1.0) (2026-08-28)


### ✨ Features

* initialize Pocket Werewolf 2.0 with React, TypeScript, Tailwind CSS, and Supabase ([21bfeca](https://github.com/AtaCanYmc/pocket-werewolf/commit/21bfeca594e839dc4951ddcf87184afcd4e6f1d4))
* **pwa:** enable instant automatic service worker update and refresh ([2b59565](https://github.com/AtaCanYmc/pocket-werewolf/commit/2b59565b0d7d1492c88e934d073978d2343c9c48))
* **settings:** add in-app full SQL schema viewer, one-click copy, and Supabase dashboard integration ([810c2bd](https://github.com/AtaCanYmc/pocket-werewolf/commit/810c2bdc0591e08ab7b725ca793996f34ad5783d))
* **settings:** direct link to supabase/schema.sql on GitHub ([cc2ba33](https://github.com/AtaCanYmc/pocket-werewolf/commit/cc2ba33c064a7a75fb6d672010be02916b9b8484))


### 🐛 Bug Fixes

* **ui:** enhance modal header and content typography contrast for light mode ([1657137](https://github.com/AtaCanYmc/pocket-werewolf/commit/16571379df60e715982f4bb09afb439d8292c03b))


### 📚 Documentation

* create comprehensive open-source documentation suite ([21af4ef](https://github.com/AtaCanYmc/pocket-werewolf/commit/21af4eff4473abca395c738a1e22bdd059eb9761))


### 👷 Continuous Integration

* update to Node 22 LTS and configure deployment concurrency ([d249a61](https://github.com/AtaCanYmc/pocket-werewolf/commit/d249a6182396689e54bae356680f2338ab8968dd))

## [2.0.0] - 2026-08-28

### 🚀 Major Architectural Rewrite
- **Serverless BaaS Migration**: Replaced legacy Node.js, Express, and Socket.io server infrastructure with **Supabase (PostgreSQL + Realtime Channels & Presence)**, achieving zero hosting costs and instantaneous real-time state synchronization.
- **Frontend Modernization**: Rewrote frontend from legacy vanilla JS/jQuery to **React 18 (Vite 5)** and **Tailwind CSS 3**.
- **100% Strict TypeScript**: Migrated entire codebase to TypeScript with strict type definitions for rooms, players, actions, votes, and game logs.

### ✨ Features
- **PWA Capabilities**: Full Progressive Web App support with offline caching, mobile safe-area paddings, and installable home screen experience on iOS/Android.
- **Dark & Light Mode Engine**: Atmosphere-aware theme engine with one-tap toggle in navigation header and settings modal.
- **4-Language i18n**: Multi-language runtime localization for English (🇬🇧), Turkish (🇹🇷), French (🇫🇷), and German (🇩🇪).
- **Procedural Audio Engine**: Web Audio API sound synthesizer producing atmospheric wolf howls, church bells, death gongs, and victory fanfares without MP3 bandwidth overhead.
- **3D Card Flip**: Interactive CSS 3D role reveal cards preventing screen peeking.
- **Automated CI/CD**: GitHub Actions pipeline for automated builds, linting, and continuous deployment to GitHub Pages.
- **Release Please & Dependabot**: Automated semantic versioning, changelog generation, and dependency security updates.

### 🎭 Supported Roles
- **Good Team**: Villager, Seer, Doctor, Witch, Hunter, Mason.
- **Evil Team**: Werewolf, Dream Wolf, Sorceress, Blind Minion, Knowing Minion.
