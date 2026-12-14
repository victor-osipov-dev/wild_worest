// Локализация RU/EN.
// Язык определяется на старте через SDK Яндекс Игр: environment.i18n.lang
// (требование 2.14). Вне платформы — по ?lang= / navigator.language.
// Все строки исходно написаны по-русски: t("русский текст") возвращает
// английский вариант, если выбран язык en. Параметры подставляются в {плейсхолдеры}.

const EN = {
  // --- загрузка / меню ---
  "ПОСЛЕДНИЙ ДЕНЬ В ЛЕСУ": "THE LAST DAY IN THE FOREST",
  "Запуск…": "Starting…",
  "Загружаем текстуры…": "Loading textures…",
  "Запекаем лес…": "Baking the forest…",
  "Грузим модели зверей…": "Loading animal models…",
  "Почти готово…": "Almost there…",
  "Готово": "Ready",
  "Сменить язык": "Change language",

  // --- HUD ---
  "Здоровье: 100<br>Мясо: 0": "Health: 100<br>Meat: 0",
  "Здоровье: {hp}<br>Мясо: {meat}": "Health: {hp}<br>Meat: {meat}",
  "Смола: есть": "Resin: found",
  "Камеры: 0 / 5": "Cameras: 0 / 5",
  "Камеры: {n} / 5": "Cameras: {n} / 5",
  "ШАХТА · ВАГОНЕТКА": "MINE · MINECART",
  "Кликни, чтобы захватить мышь": "Click to capture the mouse",
  "Стрелки / WASD — вращение камеры<br>C — следующая | X — предыдущая | M — метка<br>E или Esc — выйти":
    "Arrows / WASD — rotate camera<br>C — next | X — previous | M — marker<br>E or Esc — exit",
  "ПАУЗА": "PAUSED",
  "Настройки": "Settings",
  "Чувствительность мыши": "Mouse sensitivity",
  "Тряска камеры": "Camera shake",
  "Громкость": "Volume",
  "Меньше вспышек": "Reduce flashes",
  "Низкое здоровье — берегись": "Low health — stay careful",
  "Река выносит к свету": "The river carries you into the light",
  "натянуть лук (удерживать)": "hold to draw the bow",
  "Продолжить": "Resume",
  "Заново (дом)": "Restart (home)",
  "Достижения": "Achievements",
  "ДОСТИЖЕНИЯ": "ACHIEVEMENTS",
  "Назад": "Back",
  "Получено": "Unlocked",
  "Не получено": "Locked",
  "Попасть собственной стрелой в себя.": "Hit yourself with your own arrow.",
  "Сжечь дом дотла.": "Burn the house to the ground.",
  "Сбить летучую мышь в шахте.": "Shoot down a bat in the mine.",
  "Лесной корабль": "Forest ship",
  "Найти корабль, застрявший в лесу.": "Find the ship stranded in the forest.",
  "Найти колодец": "Find the well",
  "Найти колодец желаний.": "Find the wishing well.",
  "Колодец желаний": "Wishing well",
  "Бросить три куска мяса в колодец.": "Toss three pieces of meat into the well.",
  "Жадность": "Greed",
  "Бросить пятый кусок мяса в колодец.": "Toss a fifth piece of meat into the well.",
  "Капитан": "Captain",
  "Открыть сундук лесного корабля.": "Open the forest ship's chest.",
  "Первая поставка": "First delivery",
  "Собрать упавший сигнальный груз.": "Collect a fallen supply crate.",
  "Лесная сцена": "Forest stage",
  "Найти сцену с усилителем в лесу.": "Find the amplifier stage in the forest.",
  "Хедлайнер": "Headliner",
  "Досмотреть концерт до конца.": "Stay until the concert ends.",
  "Тишина": "Silence",
  "Выдернуть шнур до прихода волков.": "Pull the plug before the wolves arrive.",
  "Старое дупло": "Old hollow",
  "Найти мёртвое дерево с дятлом и гнездом.": "Find the dead tree with a woodpecker and a nest.",
  "Дятел-разведчик": "Woodpecker scout",
  "Сбить дятла и забрать безопасное мясо.": "Shoot the woodpecker and take the safe meat.",
  "Разоритель гнёзд": "Nest raider",
  "Разорить гнездо и пережить стаю.": "Raid the nest and survive the pack.",
  "Наблюдательный пункт": "Observation post",
  "Найти вышку с биноклем в лесу.": "Find the watchtower with binoculars.",
  "Реликвия": "Relic",
  "Посмотреть в бинокль и увидеть тайники.": "Look through the binoculars and see the caches.",
  "Паранойя": "Paranoia",
  "Включить реликвию трижды.": "Use the relic three times.",
  "Пороховая мельница": "Powder mill",
  "Найти руину с бочками пороха.": "Find the ruin with powder barrels.",
  "Пороховой склад": "Powder magazine",
  "Взорвать все три бочки.": "Blow up all three barrels.",
  "Подрывник-самоучка": "Self-taught sapper",
  "Попасть под собственный взрыв.": "Get caught in your own blast.",
  "Лесная биржа": "Forest exchange",
  "Найти биржевой пень в лесу.": "Find the exchange stump in the forest.",
  "Бык": "Bull",
  "Сорвать тройную прибыль на бирже.": "Hit a triple payout at the exchange.",
  "Лесной магнат": "Forest tycoon",
  "Три прибыльных сделки подряд.": "Three profitable trades in a row.",
  "Разорение": "Bankruptcy",
  "Три убытка подряд и волки-кредиторы.": "Three losses in a row and the debt wolves.",
  "Пушбольное поле": "Pushball field",
  "Найти поляну с гигантским мячом.": "Find the clearing with the giant ball.",
  "Пушболист": "Pushballer",
  "Забить гол в далёкие ворота.": "Score in the far goal.",
  "Автогол": "Own goal",
  "Забить мяч в свои ворота.": "Put the ball into your own goal.",
  "Хет-трик": "Hat-trick",
  "Забить три гола на пушбольном поле.": "Score three goals on the pushball field.",
  "Аварийный сигнал": "Emergency signal",
  "Разбить сигнальную лампу на вышке.": "Shoot out the signal lamp on the tower.",
  "Под обвалом": "Under the collapse",
  "Оказаться в галерее после обвала в шахте.": "End up in the gallery after the mine collapse.",
  "По-пластунски": "Crawling",
  "Выбраться через узкий лаз и сохранить лампу.": "Get through the narrow crawl and keep the lamp.",
  "С головой": "Head first",
  "Нырнуть в затопленный колодец.": "Dive into the flooded shaft.",
  "Не оглядывайся": "Don't look back",
  "Попробовать вернуться к завалу.": "Try to return to the collapse.",
  "Под лесом": "Under the forest",
  "Дойти до кристального зала.": "Reach the crystal hall.",
  "Кристальный зал": "Crystal hall",
  "Спуститься в зал с поднимающейся водой.": "Descend into the hall with rising water.",
  "Сухой проход": "Dry passage",
  "Заложить порох в сток и убрать воду.": "Put powder in the drain and remove the water.",
  "Вскрытая жила": "Opened vein",
  "Взорвать трещину в двери.": "Blast the crack in the door.",
  "По колено": "Knee-deep",
  "Попасть под ледяную воду.": "Get caught in the icy water.",
  "Выход к реке": "Way to the river",
  "Дойти до подземной реки.": "Reach the underground river.",
  "Светлячковый рейс": "Glowworm run",
  "Пройти реку с зажжённой лампой.": "Ride the river with the lamp lit.",
  "Слепой поворот": "Blind turn",
  "Пройти реку в полной темноте.": "Ride the river in complete darkness.",
  "Ни царапины": "Not a scratch",
  "Пройти светлый маршрут без единого удара.": "Finish the lit route without a single hit.",
  "На поверхности": "On the surface",
  "Выбраться из-под земли к сухому руслу.": "Emerge from underground at the dry riverbed.",
  "WASD — движение, Space — прыжок, ЛКМ (удерживать) — натянуть лук, E — дверь / камеры / монитор":
    "WASD — move, Space — jump, LMB (hold) — draw the bow, E — door / cameras / monitor",
  "Играть": "Play",

  // --- камеры / монитор ---
  "Метка поставлена": "Marker placed",
  "Метка снята": "Marker removed",
  "Камера": "Camera",
  "Следующая / предыдущая": "Next / previous",
  "Поворот камеры": "Rotate camera",
  "Поставить метку": "Place marker",
  "Выйти": "Exit",
  "НЕТ СИГНАЛА": "NO SIGNAL",
  "Камера {n} — нет сигнала": "Camera {n} — no signal",
  " — метка": " — marked",
  "Камера {n} из {m}{mark}": "Camera {n} of {m}{mark}",

  // --- подсказки ---
  "E — поковырять слизь стрелой": "E — poke the slime with an arrow",
  "E — расплавить решётку смолой": "E — melt the grate with resin",
  "E — посмотреть камеры": "E — view the cameras",
  "Мясо жарится… {n}с": "Meat is cooking… {n}s",
  "ЛКМ — съесть жареное мясо": "LMB — eat the cooked meat",
  "ЛКМ — пожарить мясо": "LMB — cook the meat",
  "Костёр: нет сырого мяса": "Campfire: no raw meat",
  "E — повесить камеру на ствол": "E — hang a camera on a tree",
  "Камеры: 5 / 5": "Cameras: 5 / 5",
  "E — открыть/закрыть дверь": "E — open/close the door",
  "E — открыть сундук ключом": "E — unlock the chest",
  "E — сундук заперт (нужен ключ)": "E — chest is locked (key needed)",
  "E — бросить мясо в колодец": "E — toss meat into the well",
  "E — колодцу нужно мясо": "E — the well wants meat",
  "E — включить лесную сцену": "E — turn on the forest stage",
  "E — выдернуть шнур": "E — pull the plug",
  "ЛКМ — дятел или гнездо": "LMB — woodpecker or nest",
  "E — посмотреть в реликвию": "E — look through the relic",
  "E — поджечь фитиль": "E — light the fuse",
  "Беги от бочек": "Run from the barrels",
  "E — вложить мясо в биржу": "E — invest meat in the exchange",
  "E — бирже нужно мясо": "E — the exchange needs meat",
  "E — пнуть мяч": "E — kick the ball",
  "Подойди к мячу": "Get closer to the ball",
  "E — попробовать вернуться": "E — try to go back",
  "E — ползти в узкий лаз": "E — crawl into the narrow passage",
  "E — нырнуть в затопленный колодец": "E — dive into the flooded shaft",
  "E — посмотреть вниз": "E — look down",
  "Найди выход: сквозняк или вода": "Find a way out: draft or water",
  "Иди к свету": "Head toward the light",
  "E — взять пороховую бочку": "E — take the powder keg",
  "Возьми порох у перил": "Take the powder by the railing",
  "E — спуститься в кристальный зал": "E — descend into the crystal hall",
  "E — заложить порох в сток": "E — put powder in the drain",
  "E — заложить порох в трещину": "E — put powder in the crack",
  "E — смотреть на реку": "E — look at the river",
  "Вода прибывает. Решай быстрее": "The water is rising. Decide faster",
  "Иди к реке": "Head to the river",
  "A/D — руль": "A/D — steer",
  "E — зажечь лампу и плыть": "E — light the lamp and push off",
  "E — плыть в темноте": "E — sail in the dark",
  "Выбери: лампа или темнота": "Choose: lamp or darkness",
  "Вернуться к дому": "Return to the house",

  // --- тосты ---
  "Жареное мясо готово — тыкни по костру": "Cooked meat is ready — click the campfire",
  "Вы загорелись!": "You are on fire!",
  "Вы горите!": "YOU'RE BURNING!",
  "Сожги дом": "Burn down the house",
  "Дом загорелся!": "The house is on fire!",
  "Крыша сгорела!": "The roof burned down!",
  "ВЫПОЛНЕНО": "COMPLETED",
  "АЧИВКА РАЗБЛОКИРОВАНА": "ACHIEVEMENT UNLOCKED",
  "Попал в себя!": "You hit yourself!",
  "Убить летучую мышь": "Kill a bat",
  "Камера взорвалась!": "Camera exploded!",
  "Камера вышла из строя!": "Camera destroyed!",
  "Здоровье и так полное": "Health is already full",
  "Жареное мясо съедено — здоровье восстановлено": "Cooked meat eaten — health restored",
  "Нет сырого мяса — охоться на кролика": "No raw meat — hunt a rabbit",
  "Мясо заряжено на жарку": "Meat put on to cook",
  "Смола получена — используйте её на решётке ямы": "Resin collected — use it on the pit grate",
  "КИСЛОТНАЯ ЗОНА — возвращайтесь к дому!": "ACID ZONE — return to the house!",
  "Вы ковыряете слизь стрелой…": "You poke the slime with an arrow…",
  "Смола на стреле. Похоже, она растворяет всё, кроме дерева.":
    "Resin on the arrow. It seems to dissolve everything except wood.",
  "Грохот в лесу… зелёная стена уже близко": "A rumble in the forest… the green wall is closing in",
  "Вы проводите смолой над решёткой…": "You drip resin over the grate…",
  "Решётка провалилась — проход в яму открыт": "The grate collapsed — the pit is open",
  "Вагонетка покатилась! Ищите красный механизм на воротах":
    "The minecart is rolling! Look for the red mechanism on the gates",
  "Метка прострелена — ворота открываются": "Target hit — the gate is opening",
  "Сигнальный груз падает где-то рядом": "A supply crate is falling nearby",
  "В грузе было мясо. Шум привлёк лису": "The crate held meat. The noise drew a fox",
  "Сундук заперт. Колодец просит три мяса": "The chest is locked. The well asks for three pieces of meat",
  "Сундук открыт: три мяса и глоток сил": "Chest opened: three meat and a sip of strength",
  "Колодцу нужно мясо. Одного хватит": "The well needs meat. One piece will do",
  "Колодец вернул силы": "The well restored your strength",
  "Из колодца выбралась лиса": "A fox climbed out of the well",
  "Колодец отдал ржавый ключ. Он подойдёт к кораблю": "The well gave up a rusty key. It may fit the ship",
  "Колодец обиделся: стая волков уже рядом": "The well is offended: a wolf pack is already near",
  "Колодец заворчал. Из глубины идёт рычание": "The well grumbles. A growl comes from below",
  "Лесной корабль. На палубе что-то блестит": "The forest ship. Something glints on deck",
  "Колодец желаний. Он ждёт подношения": "The wishing well. It awaits an offering",
  "Лесная сцена. Усилитель всё ещё включён в розетку": "The forest stage. The amp is still plugged in",
  "Лесная сцена ожила": "The forest stage came alive",
  "Третий концерт. Лес уже привык": "Third concert. The forest is used to it",
  "Сцена смолкла. Фанаты разошлись": "The stage fell silent. The fans went home",
  "Вы выдернули шнур": "You pulled the plug",
  "Из кустов вышли фанаты. Волки": "Fans emerged from the bushes. Wolves",
  "Старое дупло. Дятел и гнездо на ветке": "The old hollow. A woodpecker and a nest on the branch",
  "Дятел упал. У ствола осталось мясо": "The woodpecker fell. Meat lies by the trunk",
  "Гнездо разорено. Волки услышали шум": "The nest is raided. Wolves heard the noise",
  "Наблюдательный пункт. Бинокль ещё работает": "The observation post. The binoculars still work",
  "Реликвия показала тайники. Свет заметили волки": "The relic revealed the caches. Wolves noticed the light",
  "Реликвия ищет то, чего уже нет": "The relic searches for what is already gone",
  "Третий раз. Волки уже знают, где вышка": "Third time. The wolves already know where the tower is",
  "Свет снова ушёл в лес": "The light swept the forest again",
  "Свет привёл волков": "The light brought wolves",
  "Пороховая мельница. Бочки всё ещё полные": "The powder mill. The barrels are still full",
  "Фитиль зажжён. Беги": "The fuse is lit. Run",
  "Бочка рванула. Мясо разлетелось": "A barrel blew. Meat scattered",
  "Все бочки рванули. Склад пуст": "All barrels blew. The magazine is empty",
  "Взрыв услышали волки": "Wolves heard the blast",
  "Лесная биржа. Мясо можно вложить в рост": "The forest exchange. Meat can be invested for growth",
  "Бирже нужно мясо. Хотя бы одно": "The exchange needs meat. At least one piece",
  "Курс упал. Мясо сгорело": "The rate fell. The meat is gone",
  "Курс не изменился": "The rate did not change",
  "Три роста подряд. Биржа выдала премию": "Three gains in a row. The exchange paid a bonus",
  "Три падения подряд. Волки-кредиторы уже рядом": "Three losses in a row. The debt wolves are already near",
  "Пушбольное поле. Мяч ждёт удара": "The pushball field. The ball awaits a kick",
  "Мяч далеко. Подойди ближе": "The ball is too far. Get closer",
  "Мяч пошёл. Ворота напротив и позади": "The ball is rolling. Goals ahead and behind",
  "Гол в далёкие ворота. +1 мясо": "A goal in the far net. +1 meat",
  "Три гола. Лес аплодирует": "Three goals. The forest applauds",
  "В свои ворота. Волки смеются из кустов": "Into your own net. Wolves laugh from the bushes",
  "Шум игры привёл волков": "The noise of the game brought wolves",
  "Лампа разбита. Сигнал ушёл по всему лесу": "The lamp is broken. The signal swept the whole forest",
  "Обвал. Впереди только темнота": "A collapse. Only darkness ahead",
  "Назад хода нет. Обвал завалил проход": "No way back. The collapse sealed the passage",
  "Узкий лаз. Ты прополз и сохранил лампу": "The narrow crawl. You got through and kept the lamp",
  "Ты нырнул. Вода ушла, лампа осталась в колодце": "You dove. The water drained, the lamp stayed in the shaft",
  "Кристаллы внизу светятся. Дальше — спуск": "Crystals glow below. The descent continues",
  "Пороховая бочка у тебя. Одна": "The powder keg is yours. One only",
  "Без пороха вниз нельзя. Бочка у перил": "No powder, no descent. The keg is by the railing",
  "Кристальный зал. Вода прибывает": "The crystal hall. The water is rising",
  "Сток открыт. Вода уходит": "The drain is open. The water is leaving",
  "Трещина вскрыта. Вода всё ещё прибывает": "The crack is open. The water is still rising",
  "Вода ледяная. Она прибывает": "The water is icy. It is rising",
  "Река уходит в темноту. Дальше — сплав": "The river disappears into the dark. Next — the raft",
  "Нужен порох": "Powder is needed",
  "Порох уже потрачен": "The powder is already spent",
  "Река уходит в темноту. Выбери: лампа или темнота": "The river fades into darkness. Choose: lamp or darkness",
  "Слева темнота, справа лампа": "Darkness on the left, lamp on the right",
  "Лампа зажжена. Держись за руль": "The lamp is lit. Hold the steering",
  "Темнота. Слушай течение": "Darkness. Listen to the current",
  "Сухое русло. Дом далеко": "A dry riverbed. The house is far",

  // --- шахта ---
  "Ворота закрыты! Прострелите красную метку": "Gate closed! Shoot the red target",
  "Впереди ворота — стреляйте по красной метке": "Gate ahead — shoot the red target",
  "Ворота {n} из {m} · {d} м": "Gate {n} of {m} · {d} m",
  "Ворота {n} из {m} · до выхода {d} м": "Gates {n} of {m} · {d} m to exit",
  "Ворота держит чека лебёдки — прострелите красный клин":
    "The gate is held by a winch pin — shoot the red cotter pin",
  "Цепь заперта навесным замком — сбейте красный замок":
    "The chain is locked with a padlock — shoot the red lock",
  "Бочка пороха подпирает запор — подорвите её выстрелом":
    "A powder keg braces the latch — shoot it",
  "Ворота закрыты! {hint}": "Gate closed! {hint}",
  "Впереди ворота — {hint}": "Gate ahead — {hint}",
  "Клин выбит — противовес поднимает ворота":
    "Pin knocked out — the counterweight lifts the gate",
  "Замок сбит — цепь разматывается, ворота идут вверх":
    "Lock shot off — the chain unwinds and the gate rises",
  "Порох рванул — ворота сорвало с рамы":
    "The powder blew — the gate was blown off its frame",
  "Секреты: {n} / {m}": "Secrets: {n} / {m}",
  "Пасхалка: канарейка на свободе!": "Easter egg: the canary is free!",
  "Пасхалка: шахтёрская каска": "Easter egg: a miner's helmet",
  "Вагонетка покатилась! Впереди ворота и завалы":
    "The minecart is rolling! Gates and rockfalls ahead",
  "Чека лебёдки держит створку — прострелите красный клин":
    "A winch pin holds the gate — shoot the red cotter pin",
  "Прострелите красный заряд в камнях": "shoot the red charge in the rocks",
  "Завал! {hint}": "Rockfall! {hint}",
  "Впереди завал — {hint}": "Rockfall ahead — {hint}",
  "Завал · {d} м": "Rockfall · {d} m",
  "До обвала {d} м": "{d} m to the collapse",
  "Впереди обвал — держитесь!": "Collapse ahead — hold on!",
  "Обвал!": "Collapse!",
  "Обвал! Вагонетка срывается в провал": "Collapse! The cart plunges into the pit",
  "Заряд сработал — завал разнесло": "The charge went off — the rockfall is cleared",
  // Таблички в шахте.
  "ШАХТА №7": "SHAFT No. 7",
  "ОПАСНО": "DANGER",
  "НЕ ОСТАНАВЛИВАЙСЯ": "DO NOT STOP",
  "ЗДЕСЬ БЫЛ КОТ": "A CAT WAS HERE",
  "ЧЕКА ЛЕБЁДКИ": "WINCH PIN",
  "ЗАМОК НА ЦЕПИ": "CHAIN LOCK",
  "БОЧКА ПОРОХА": "POWDER KEG",
  "ЗАРЯД": "CHARGE",

  // --- сюжет: цели ---
  "НОВАЯ ЦЕЛЬ · {n}/{m}": "NEW OBJECTIVE · {n}/{m}",
  "Посмотрите монитор": "Check the monitor",
  "В лесу что-то грохнуло. Проверьте камеры — E у монитора в доме.":
    "Something crashed in the forest. Check the cameras — press E at the monitor in the house.",
  "Проверьте камеру": "Inspect the camera",
  "Одна камера не отвечает. Дойдите до неё и снимите остальные (E).":
    "One camera is offline. Reach it and take down the others (E).",
  "Исследуйте остатки": "Investigate the remains",
  "Кислота растворила камеру — у дерева осталась слизь. Нажмите E и поковыряйте её стрелой.":
    "Acid dissolved the camera — slime remains on the tree. Press E and poke it with an arrow.",
  "Расплавьте решётку": "Melt the grate",
  "Смола растворяет всё, кроме дерева. Опустите её на железную решётку над ямой (E).":
    "Resin dissolves everything except wood. Drip it onto the iron grate over the pit (E).",
  "Спуститесь под землю": "Go underground",
  "Прыгните в открывшуюся яму.": "Jump into the open pit.",
  "Пройдите шахту": "Clear the mine",
  "Простреливайте красные механизмы на воротах (чека, замок, порох), чтобы вагонетка ехала дальше.":
    "Shoot the red mechanisms on the gates (pin, lock, powder) to keep the minecart moving.",
  "ШАХТА ПРОЙДЕНА": "MINE CLEARED",
  "Вы выбрались из-под земли, пока лес наверху поглощала кислота.":
    "You made it out from underground while acid consumed the forest above.",
  "Начать заново": "Start over",

  // --- тестовые сцены (?scene=...) ---
  "ТЕСТ: {name}": "TEST: {name}",
  "Цель: {goal}": "Goal: {goal}",
  "Механики:": "Mechanics:",
  "Старт:": "Start:",
  "Сделайте:": "Do this:",
  "Ожидается:": "Expected:",
  "Не покрывает:": "Not covered:",
  "R — перезапустить · N/P — следующая/предыдущая сцена":
    "R — restart · N/P — next/previous scene",
  "Стрелы · две жизни · урон": "Arrows · two lives · damage",
  "Проверить застревание стрел и две жизни лисы/волка, урон и смерть игрока.":
    "Check arrow sticking, two lives of the fox/wolf, damage and player death.",
  "ЛКМ — натяжение лука, полёт и гравитация стрелы": "LMB — draw the bow, arrow flight and gravity",
  "попадание по хитбоксу зверя, урон 1": "hit the animal's hitbox, 1 damage",
  "стрела застревает в звере и следует за ним": "the arrow sticks in the animal and follows it",
  "лиса/волк: 2 жизни, после первого попадания — агрессия":
    "fox/wolf: 2 lives, aggression after the first hit",
  "смерть зверя и отлипание стрелы": "animal death and the arrow falling off",
  "урон игроку, красная вспышка, смерть и респавн":
    "damage to the player, red flash, death and respawn",
  "Поляна. HP 40, 0 мяса. Лиса в ~10 м, волк в ~13 м. Их скорость обнулена, чтобы было удобно целиться.":
    "Clearing. HP 40, 0 meat. Fox at ~10 m, wolf at ~13 m. Their speed is zero to make aiming easier.",
  "Кликните по экрану — захват мыши.": "Click the screen to capture the mouse.",
  "Кликните по экрану.": "Click the screen.",
  "Выстрелите в лису один раз (удержите ЛКМ 0.5–1 с и отпустите).":
    "Shoot the fox once (hold LMB for 0.5–1 s and release).",
  "Проверьте: стрела торчит в лисе, лиса жива и смотрит на вас.":
    "Check: the arrow sticks in the fox, the fox is alive and looking at you.",
  "Выстрелите в лису второй раз — она умрёт, стрела упадёт.":
    "Shoot the fox a second time — it dies and the arrow drops.",
  "Повторите оба выстрела на волке.": "Repeat both shots on the wolf.",
  "Подойдите к зверю вплотную и дайте ему ударить — HP упадёт, экран покраснеет.":
    "Get close to the animal and let it hit you — HP drops and the screen flashes red.",
  "Доведите HP до нуля — смерть и возврат на старт сцены.":
    "Bring HP to zero — death and return to the scene start.",
  "После 1-го попадания зверь жив (1 HP) и стрела видна в нём; после 2-го — смерть, тело исчезает через 0.7 с, стрела падает и подбирается ЛКМ. Удар волка — 12 HP, лисы — 8. При 0 HP игрок воскресает на старте сцены со 100 HP.":
    "After the 1st hit the animal is alive (1 HP) with the arrow visible in it; after the 2nd — death, the body disappears after 0.7 s, the arrow drops and can be picked up with LMB. Wolf hit — 12 HP, fox — 8. At 0 HP the player respawns at the scene start with 100 HP.",
  "Кролик и мясо, костёр, камеры, дом, шахта. Обычное преследование зверей здесь не проверяется (speed=0).":
    "Rabbit and meat, campfire, cameras, house, mine. Normal animal chasing is not tested here (speed=0).",
  "Кролик · мясо · костёр": "Rabbit · meat · campfire",
  "Проверить цикл добычи и лечения: кролик → мясо → жарка → еда.":
    "Check the hunting and healing loop: rabbit → meat → cooking → eating.",
  "кролик: 1 HP, убегает от игрока ближе 4.2 м": "rabbit: 1 HP, flees from the player within 4.2 m",
  "дроп мяса при смерти кролика": "meat drop when the rabbit dies",
  "автоподбор мяса в радиусе 1.2 м и счётчик в HUD": "auto-pickup of meat within 1.2 m and the HUD counter",
  "костёр: ЛКМ жарит 8 с, готовое мясо лечит до 100 HP":
    "campfire: LMB cooks for 8 s, cooked meat heals up to 100 HP",
  "сообщения «нет мяса» и «здоровье полное»": "messages «no meat» and «health full»",
  "У костра (HP 40, 0 мяса), два кролика в 8–11 м. Хищников нет.":
    "By the campfire (HP 40, 0 meat), two rabbits at 8–11 m. No predators.",
  "Нажмите ЛКМ у костра без мяса — появится сообщение «Нет сырого мяса».":
    "Press LMB at the campfire with no meat — the message «No raw meat» appears.",
  "Застрелите кролика и подойдите к выпавшему мясу — оно подберётся само.":
    "Shoot a rabbit and walk to the dropped meat — it is picked up automatically.",
  "Нажмите ЛКМ у костра — начнётся жарка (8 с), на шампуре появится мясо.":
    "Press LMB at the campfire — cooking starts (8 s) and meat appears on the spit.",
  "Дождитесь готовности и нажмите ЛКМ ещё раз — HP станет 100.":
    "Wait until it is ready and press LMB again — HP becomes 100.",
  "Убейте второго кролика, возьмите мясо и попробуйте жарить при полном HP.":
    "Kill the second rabbit, take the meat and try cooking at full HP.",
  "Мясо падает рядом с кроликом и исчезает при подходе, счётчик «Мясо» растёт. Во время жарки подсказка считает секунды; после еды HP = 100 и при полном здоровье отображается «Здоровье и так полное».":
    "Meat drops next to the rabbit and disappears when approached; the «Meat» counter increases. During cooking the hint counts seconds; after eating HP = 100 and at full health «Health is already full» is shown.",
  "Хищники и их урон, застревание стрел, камеры, дом, шахта.":
    "Predators and their damage, arrow sticking, cameras, house, mine.",
  "Камеры и монитор": "Cameras and monitor",
  "Проверить монитор, фид, переключение камер, метку и снятие камеры.":
    "Check the monitor, the feed, camera switching, the marker and camera removal.",
  "E у экрана — вход в режим монитора": "E at the screen — enter monitor mode",
  "фид активной камеры на экране": "active camera feed on the screen",
  "C/X — переключение, WASD/стрелки — поворот": "C/X — switch, WASD/arrows — rotate",
  "M — метка, стрелка-навигатор после выхода": "M — marker, navigator arrow after exit",
  "E по камере в радиусе 8 м — снять камеру": "E on a camera within 8 m — remove it",
  "Внутри дома перед монитором. Две камеры уже установлены (одна у двери, вторая над поляной), 3 слота свободны. HP 100.":
    "Inside the house in front of the monitor. Two cameras are installed (one by the door, one over the clearing), 3 slots free. HP 100.",
  "Кликните по экрану, нажмите E, глядя на монитор.": "Click the screen, then press E while looking at the monitor.",
  "Покрутите камеру стрелками/WASD, переключите C и X — проверьте фид.":
    "Rotate the camera with arrows/WASD, switch with C and X — check the feed.",
  "Поставьте метку M, выйдите E или Esc и посмотрите на стрелку-навигатор.":
    "Place a marker with M, exit with E or Esc and look at the navigator arrow.",
  "Выйдите из дома, посмотрите на камеру у двери и нажмите E — камера снимется.":
    "Leave the house, look at the camera by the door and press E — it is removed.",
  "Экран загорается картинкой с камеры; счётчик «Камеры: 2 / 5». У отмеченной камеры рядом с номером появляется «— метка». Метка переживает выход по E/Esc, стрелка указывает на неё. E по камере удаляет её и уменьшает счётчик.":
    "The screen lights up with the camera feed; the counter reads «Cameras: 2 / 5». The marked camera shows «— marked» next to its number. The marker survives exiting with E/Esc and the arrow points to it. Pressing E on a camera removes it and decreases the counter.",
  "Постановка камеры на ствол дерева (деревья начинаются за 26 м от центра), урон/охота, костёр, шахта.":
    "Mounting a camera on a tree trunk (trees start 26 m from the centre), damage/hunting, campfire, mine.",
  "Дом: дверь и стекло": "House: door and glass",
  "Проверить открытие двери и разбивание окна стрелой.": "Check opening the door and breaking the window with an arrow.",
  "E в радиусе 4 м — открыть/закрыть дверь": "E within 4 m — open/close the door",
  "плавный доворот створки (-100°, 2.2 рад/с)": "smooth door rotation (-100°, 2.2 rad/s)",
  "попадание стрелы в стекло → 16 осколков": "arrow hits the glass → 16 shards",
  "Перед домом, в 2 м от двери. Дверь закрыта, окно цело. HP 100.":
    "In front of the house, 2 m from the door. The door is closed, the window intact. HP 100.",
  "Нажмите E — дверь откроется; нажмите ещё раз — закроется.": "Press E — the door opens; press again — it closes.",
  "Обойдите дом слева и встаньте так, чтобы окно (левая стена) было перед вами.":
    "Walk around the house on the left and stand so the window (left wall) is in front of you.",
  "Выстрелите в стекло — оно должно разбиться.": "Shoot the glass — it should break.",
  "Нажмите R, чтобы вернуть дверь и стекло в исходное состояние.":
    "Press R to reset the door and glass to their initial state.",
  "Подсказка «E — открыть/закрыть дверь», створка плавно поворачивается. После попадания стекло исчезает и сыплются 16 осколков (живут 2–4 с).":
    "The hint «E — open/close the door» appears and the door rotates smoothly. After the hit the glass disappears and 16 shards fall (they live 2–4 s).",
  "Внутренняя мебель, монитор и камеры, охота, шахта.":
    "Interior furniture, monitor and cameras, hunting, mine.",
  "Шахта · вагонетка": "Mine · minecart",
  "Проверить поездку в вагонетке по извилистому тоннелю: ворота с механизмами, завалы с зарядом, повороты, мышей, пасхалки и финальный обвал.":
    "Check the minecart ride along a winding tunnel: gate mechanisms, rockfalls cleared with a charge, turns, bats, easter eggs and the final collapse.",
  "вагонетка едет сама, тормозит перед воротами и завалами":
    "the cart drives itself and brakes before gates and rockfalls",
  "тоннель с тремя поворотами": "a tunnel with three turns",
  "три механизма: чека лебёдки, замок на цепи, бочка пороха":
    "three mechanisms: winch pin, chain lock, powder keg",
  "два завала: попадание в красный заряд разносит камни":
    "two rockfalls: hitting the red charge scatters the rocks",
  "пыль, падающие камни, тряска на битых путях, сбиваемые стрелой мыши":
    "dust, falling rocks, shaking on broken track, bats you can shoot down",
  "финал: обвал, вагонетка срывается в провал":
    "finale: a collapse, the cart plunges into the pit",
  "две пасхалки: канарейка и скелет шахтёра":
    "two easter eggs: a canary and a miner skeleton",
  "Вы уже в вагонетке в начале тоннеля. HP 100. Впереди трое ворот, два завала и обвал в конце.":
    "You are already in the cart at the start of the tunnel. HP 100. Three gates, two rockfalls and a collapse at the end lie ahead.",
  "Кликните по экрану — захват мыши.": "Click the screen to capture the mouse.",
  "Подъезжая к воротам, найдите красный механизм с пульсирующим кольцом и табличкой.":
    "As you approach a gate, find the red mechanism with a pulsing ring and a sign.",
  "Выстрелите в него и проследите: противовес падает, трос тянется за ним, створка поднимается.":
    "Shoot it and watch: the counterweight falls, the rope follows it, the gate rises.",
  "У завала найдите красный заряд в камнях и прострелите его — путь освободится.":
    "At a rockfall, find the red charge in the rocks and shoot it — the way opens.",
  "На среднем участке проверьте тряску и искры на битых путях; собейте мышь стрелой — она упадёт на пол.":
    "In the middle section check the shaking and sparks on the broken track; shoot a bat down — it falls to the floor.",
  "Прострелите пасхалки: клетку с канарейкой и каску скелета.":
    "Shoot the easter eggs: the canary cage and the skeleton's helmet.",
  "Доедьте до конца: начнётся обвал, и вагонетка упадёт в провал.":
    "Ride to the end: the collapse starts and the cart falls into the pit.",
  "Нажмите R для повтора.": "Press R to replay.",
  "Вагонетка останавливается перед закрытыми воротами и завалами. После попадания в механизм трос остаётся соединённым с падающим противовесом, створка уходит вверх, движение продолжается. Заряд разносит камни. Ближе к концу пол обрывается: камни падают, вагонетка срывается в провал, экран затемняется и шахта считается пройденной. Счётчик «Секреты» растёт до 2 / 2, у каждой пасхалки свой эффект. Сбитая стрелой мышь падает на пол и выдаёт ачивку.":
    "The cart stops before closed gates and rockfalls. After the mechanism is hit the rope stays connected to the falling counterweight, the gate slides up and the ride continues. The charge scatters the rocks. Near the end the floor gives way: rocks fall, the cart plunges into the pit, the screen fades and the mine counts as cleared. The «Secrets» counter grows to 2 / 2, and each easter egg has its own effect. A bat shot down falls to the floor and grants an achievement.",
  "Сюжетная решётка над ямой и переход из леса в шахту (проверяются в обычной игре), звери, дом, камеры.":
    "The story grate over the pit and the transition from the forest into the mine (tested in the normal game), animals, house, cameras.",
  "Шахта пройдена! R — повторить": "Mine cleared! Press R to replay",

  // --- тестовые сцены подземелья ---
  "Подземелье · галерея": "Underground · gallery",
  "Проверить выбор пути после обвала: узкий лаз или затопленный колодец, балкон с порохом и спуск в кристальный зал.":
    "Check the path choice after the collapse: the narrow crawl or the flooded shaft, the powder balcony and the descent into the crystal hall.",
  "старт в галерее после обвала": "start in the gallery after the collapse",
  "два выхода: узкий лаз и затопленный колодец": "two exits: a narrow crawl and a flooded shaft",
  "лаз: −8 HP и лампа остаётся; колодец: лампа теряется, вода уходит":
    "crawl: −8 HP and the lamp stays; shaft: the lamp is lost, the water drains",
  "балкон с обрывом: осмотр вниз и пороховая бочка":
    "balcony over the chasm: look down and take the powder keg",
  "спуск в кристальный зал только с порохом":
    "the descent into the crystal hall requires powder",
  "Галерея после обвала. HP 100, пороха нет. Впереди два выхода и балкон.":
    "The gallery after the collapse. HP 100, no powder. Two exits and a balcony ahead.",
  "Подойдите к левому колодцу (синяя вода) или правому лазу (зелёный сквозняк) и нажмите E.":
    "Approach the left shaft (blue water) or the right crawl (green draft) and press E.",
  "Проверьте: после лаза HP −8 и остаётся лампа; после нырка колодец сухой, лампа потеряна.":
    "Check: after the crawl HP −8 and the lamp remains; after the dive the shaft is dry and the lamp is lost.",
  "После выбора вы окажетесь на балконе. Подойдите к краю и нажмите E — посмотрите вниз.":
    "After the choice you end up on the balcony. Approach the edge and press E to look down.",
  "Возьмите пороховую бочку у перил (E) и снова подойдите к краю.":
    "Take the powder keg by the railing (E) and return to the edge.",
  "Нажмите E у края — спуск в кристальный зал.":
    "Press E at the edge to descend into the crystal hall.",
  "Нажмите R и повторите со вторым выходом.":
    "Press R and repeat with the other exit.",
  "Заслонка исчезает после выбора, игрок оказывается на балконе. Без пороха спуск не начинается; с порохом — переход в кристальный зал. При нырке вода в колодце уходит, при лазе остаётся лампа.":
    "The slab disappears after the choice and the player reaches the balcony. Without powder the descent does not start; with powder it leads to the crystal hall. Diving drains the shaft, crawling keeps the lamp.",
  "Стрельба и бой, вода кристального зала и река (отдельные сцены), поверхностные локации и сюжет.":
    "Shooting and combat, the crystal hall water and the river (separate scenes), surface locations and story.",

  "Кристальный зал · вода": "Crystal hall · water",
  "Проверить поднимающуюся воду и выбор пороха: сток или трещина двери, открытие двери и выход к реке.":
    "Check the rising water and the powder choice: the drain or the door crack, opening the door and reaching the river.",
  "вода прибывает, в бассейне наносит урон": "the water rises and hurts inside the pool",
  "сток порохом опускает воду": "powder in the drain lowers the water",
  "трещина двери открывает проход, но вода продолжает прибывать":
    "the door crack opens the way, but the water keeps rising",
  "дверь и выход к реке": "the door and the way to the river",
  "кольцо воды, пузыри и свет": "water ring, bubbles and light",
  "Кристальный зал. HP 70, порох в руках. Подъём воды начнётся через ~20 секунд.":
    "The crystal hall. HP 70, powder in hand. The water starts rising in ~20 seconds.",
  "Осмотрите бассейн, островок и дверь.": "Inspect the pool, the island and the door.",
  "Подойдите к стоку с вентилем и нажмите E — заложить порох в сток.":
    "Approach the drain with the valve and press E to put powder in the drain.",
  "Проверьте: вода уходит, дверь открывается.": "Check: the water drains and the door opens.",
  "Или нажмите R и заложите порох в трещину двери — дверь откроется, но вода продолжит прибывать.":
    "Or press R and put the powder into the door crack — the door opens, but the water keeps rising.",
  "Пройдите в дверь и дойдите до реки.": "Go through the door and reach the river.",
  "Сток осушает воду; трещина оставляет воду, но оба варианта открывают дверь. Вода наносит урон, пока игрок в бассейне. После двери появляется выход к реке.":
    "The drain removes the water; the crack leaves it, but both open the door. Water hurts while the player is in the pool. Beyond the door the river exit appears.",
  "Плот (следующая сцена), галерея и выбор выхода, поверхность.":
    "The raft (next scene), the gallery and the exit choice, the surface.",

  "Светящаяся река · лампа": "Glow river · lamp",
  "Проверить рейс на плоту с лампой: управление, камни, урон и финиш.":
    "Check the raft ride with the lamp: steering, rocks, damage and the finish.",
  "A/D — руль, плот движется сам": "A/D — steer, the raft moves by itself",
  "фонарь впереди освещает камни": "the front lamp lights up the rocks",
  "удар о камень: урон, замедление, искры": "hitting a rock: damage, slowdown, sparks",
  "финиш и выход на поверхность": "finish and exit to the surface",
  "Плот в начале реки. Лампа горит, HP 100.": "The raft at the start of the river. The lamp is lit, HP 100.",
  "Ведите плот A/D, объезжая камни.": "Steer the raft with A/D, going around the rocks.",
  "Проверьте: при ударе HP падает, плот замедляется, летят искры, камень исчезает.":
    "Check: on a hit HP drops, the raft slows, sparks fly and the rock disappears.",
  "Доедьте до конца и посмотрите на выход.": "Ride to the end and look at the exit.",
  "Плот идёт по реке, лампа светит вперёд. При ударе — урон 8, замедление и искры; в конце — выход на поверхность.":
    "The raft moves along the river and the lamp lights the way. A hit deals 8 damage, slows the raft and makes sparks; at the end you reach the surface.",
  "Тёмный рейс (отдельная сцена), кристальный зал, галерея, поверхностные локации.":
    "The dark ride (separate scene), the crystal hall, the gallery, surface locations.",

  "Светящаяся река · темнота": "Glow river · darkness",
  "Проверить тёмный рейс: выше скорость, слабое свечение камней и больший урон.":
    "Check the dark ride: higher speed, faint rock glow and more damage.",
  "A/D — руль, скорость выше": "A/D — steer, higher speed",
  "фонарь выключен": "the lamp is off",
  "камни видны по свечению": "rocks are visible by their glow",
  "удар больнее, замедление": "harder hits, slowdown",
  "финиш и выход": "finish and exit",
  "Плот в начале реки. Фонарь не горит, HP 100.": "The raft at the start of the river. The lamp is off, HP 100.",
  "Ведите плот A/D по свечению кромок и камней.": "Steer the raft with A/D using the glow of the edges and rocks.",
  "Убедитесь, что фонаря нет, а скорость выше, чем в светлом рейсе.":
    "Make sure the lamp is gone and the speed is higher than in the lit ride.",
  "Проверьте урон от камня.": "Check the damage from a rock.",
  "Доедьте до конца; нажмите R.": "Ride to the end; press R.",
  "Фонарь и его ореол скрыты. Скорость 10 против 6, урон 18 против 8. Камни видны по зелёным верхушкам.":
    "The lamp and its halo are hidden. Speed is 10 vs 6, damage 18 vs 8. Rocks are visible by their green tops.",
  "Светлый рейс (отдельная сцена), кристальный зал, галерея.":
    "The lit ride (separate scene), the crystal hall, the gallery.",

  // --- стартовый экран и HUD ---
  "Кислотная стена сжимается к дому. Найдите, что убивает лес, — и уходите под землю.":
    "The acid wall is closing in on the house. Find what is killing the forest — and get underground.",
  "движение": "move",
  "прыжок": "jump",
  "натянуть лук": "draw the bow",
  "взаимодействие": "interact",
  "ЛКМ": "LMB",
  "Звук: вкл": "Sound: on",
  "Звук: выкл": "Sound: off",
  "Смола": "Resin",
  "Низкое здоровье — мясо у костра восстановит силы":
    "Low health — meat at the campfire will restore you",
  "КИСЛОТА · до безопасной зоны {n} м": "ACID · {n} m to the safe zone",
  "КИСЛОТА! Снаружи вы теряете здоровье": "ACID! You lose health outside the safe zone.",
  "Мясо. Пожарьте его у костра (ЛКМ) и съешьте — здоровье восстановится":
    "Meat. Cook it at the campfire (LMB) and eat it to restore health.",
  "Вы погибли. Очнулись у дома": "You died and woke up at the house.",
  "Вы погибли. Очнулись на поверхности": "You died and woke up on the surface.",
  "До цели: {n} м": "To the goal: {n} m",
  "Кислота отступила. Световые столбы отметили места в лесу":
    "The acid has receded. Light pillars mark places in the forest.",
  "Кислота отступила. Лес снова свободен": "The acid has receded. The forest is free again.",
  "ЛОКАЦИИ ОТКРЫТЫ": "LOCATIONS UNLOCKED",
  "Кислота отступила. Исследуйте лес по столбам света или вернитесь к дому.":
    "The acid has receded. Explore the forest by the light pillars or return home.",

  // --- финальный экран ---
  "ВОЗВРАЩЕНИЕ": "RETURN",
  "ДОМ": "HOME",
  "Вы выбрались из-под земли. Кислота отступила, и лес снова можно исследовать. Но что-то в нём изменилось.":
    "You climbed out of the ground. The acid has receded and the forest can be explored again. But something in it has changed.",
  "МИНУТ": "MINUTES",
  "СЪЕДЕНО МЯСА": "MEAT EATEN",
  "АЧИВКИ": "ACHIEVEMENTS",
  "ЛОКАЦИИ": "LOCATIONS",
  "Играть снова": "Play again",
  "Продолжить исследовать": "Keep exploring",

  // --- уточнённые шаги сюжета ---
  "Одна камера не отвечает. Дойдите до места, где она стояла, и осмотрите слизь на земле.":
    "One camera is not responding. Walk to where it stood and inspect the slime on the ground.",
  "Кислота растворила камеру — у дерева осталась слизь. Подойдите и нажмите E, чтобы поковырять её стрелой.":
    "The acid dissolved the camera — slime is left by the tree. Approach it and press E to poke it with an arrow.",
};

const CIS = new Set(["be", "kk", "uk", "uz", "ky", "tt"]);
const SUPPORTED = new Set(["ru", "en"]);

function normalize(code) {
  if (!code) return null;
  const s = String(code).toLowerCase();
  if (s.startsWith("ru") || CIS.has(s)) return "ru";
  if (s.startsWith("en")) return "en";
  return "en"; // резервный язык для неподдерживаемых локалей
}

function guessFromUrlOrBrowser() {
  const q = new URLSearchParams(location.search).get("lang");
  if (q && SUPPORTED.has(q.toLowerCase())) return q.toLowerCase();
  return normalize(navigator.language) || "en";
}

let lang = guessFromUrlOrBrowser();
const listeners = new Set();

export function getLang() { return lang; }

export function t(ru, params) {
  const src = lang === "en" ? (EN[ru] ?? ru) : ru;
  if (!params) return src;
  return src.replace(/\{(\w+)\}/g, (m, key) =>
    Object.prototype.hasOwnProperty.call(params, key) ? String(params[key]) : m);
}

export function onLangChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function applyStatic() {
  document.documentElement.lang = lang;
  document.querySelectorAll("[data-i18n]").forEach((el) => {
    el.textContent = t(el.dataset.i18n);
  });
  document.querySelectorAll("[data-i18n-html]").forEach((el) => {
    el.innerHTML = t(el.dataset.i18nHtml);
  });
  const btn = document.getElementById("langBtn");
  if (btn) {
    const label = btn.querySelector("[data-lang-label]");
    if (label) label.textContent = lang === "ru" ? "English" : "Русский";
    btn.title = t("Сменить язык");
  }
}

export function setLang(next) {
  const norm = normalize(next);
  if (!norm || norm === lang) return;
  lang = norm;
  applyStatic();
  for (const fn of listeners) { try { fn(lang); } catch (e) { console.warn("i18n listener:", e); } }
}

// Загрузка официального скрипта SDK. На сервере Яндекса — относительный путь,
// на своём домене — абсолютный (по документации SDK).
function loadScript(src) {
  return new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = src;
    s.async = true;
    s.onload = resolve;
    s.onerror = reject;
    document.head.appendChild(s);
  });
}

const withTimeout = (p, ms) => Promise.race([
  p,
  new Promise((_, reject) => setTimeout(() => reject(new Error("sdk timeout")), ms)),
]);

async function detectYandexLang() {
  const onYandex = /yandex\.(ru|com|com\.tr|kz|by|uz)/i.test(location.hostname);
  const urls = onYandex
    ? ["/sdk.js", "https://sdk.games.s3.yandex.net/sdk.js"]
    : ["https://sdk.games.s3.yandex.net/sdk.js"];
  for (const url of urls) {
    try {
      if (!window.YaGames) await withTimeout(loadScript(url), 4000);
      if (!window.YaGames) continue;
      const ysdk = await withTimeout(window.YaGames.init(), 4000);
      window.ysdk = ysdk;
      const code = ysdk?.environment?.i18n?.lang;
      if (code) return normalize(code);
    } catch { /* не в Яндекс Играх — остаётся язык браузера */ }
  }
  return null;
}

// Вызывается сразу при запуске, пока виден экран загрузки.
export function initI18n() {
  applyStatic();
  detectYandexLang().then((code) => { if (code) setLang(code); });
}
