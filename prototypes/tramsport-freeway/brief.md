# Game Brief: Tramsport Freeway

## In your words
gra transportowa z rzutem izometertyecznym gdzie trzeba przewozić surowce do losowo generowanych przetwórni. Mapa ma być generowana losowo, ma być drzewko inwestycyjne gdzie można rozwijać swoją firme np. na start tylko drewno na deski i można do tego dokupić magazyn na drewno, autobus transportowy dla pracowników albo np. deski na meble transportować.

1. Trasy: tworzysz punkty odkąd dokąd. Drogi są generowane losowo, ale wraz z czasem gry miasto i drogi mają się rozrastać.
2. Przegrana: narazie nie uwzględniamy przegrania.
3. Odczucie: na spokojnie, gracz patrzy i poprawia wąskie gardła. W mieście mają istnieć również korki i samochody osobe które blokują ruch. Ma być system czasu i godzin szczytu.
4. Wygląd: Grafika w stylu islanders będzie idealna.
5. Trudność: tak jak jest jest idealnie
6. Cel: Mają być różne łańcuchy które stają się coraz bardziej zaawansowane. Np. w międzyczasie przed meblami odblokowuje się węgiel, potem żelazo i kolej. Tworzenie zsypów rudy transport do przetwórstwa, potem żelazo potem stal potem można do mebli dać narzędziownie. Z narzędziowni albo do meblarni małym pojazdem albo do sklepu budowlanego. Węgiel również do eletkrowni. Stwórz jeszcze 3 łańcuchy które będą się zazębiać na różnych etapach. Interesuje mnie narazie transport lądowy i kolejowy.
7. Zakres: pełna wersja

**Pitch:** Budujesz firmę transportową na losowej, izometrycznej wyspie — wyznaczasz trasy ciężarówek i pociągów między kopalniami, lasami i przetwórniami, a miasto wokół rośnie, korkuje się w godzinach szczytu i zmusza cię do poprawiania sieci.

**Genre:** logistyka/transport + tycoon (factory-automation + management-tycoon)

**Controls:** *(guessed)* Mysz: klik budynek-źródło → klik budynek-cel = trasa; prawy przycisk / przeciąganie = przesuwanie kamery, kółko = zoom; Q/E obrót widoku o 90°; Spacja pauza; 1/2/3 prędkość czasu; T lub przycisk = drzewko inwestycji.

**Question:** Czy wyznaczanie tras i usuwanie korków w rosnącym mieście przez 15–20 minut jest satysfakcjonujące, a drzewko inwestycji ciągle daje „następną rzecz do odblokowania”?

**Hooks:** Żywe miasto, które ci przeszkadza: auta osobowe korkują drogi w godzinach szczytu, miasto rośnie i dobudowuje ulice — a łańcuchy produkcji zazębiają się, więc jeden towar (węgiel, deski, stal) karmi kilka gałęzi naraz.

**Intent:** soft or no failure (you said)

## Look and references
- Look: pastelowa makieta low-poly na pływającej wyspie; miękkie cienie, delikatna mgła przy krawędziach; trawa szałwiowo-zielona, woda turkusowa, drogi jasnoszare, tory ciemnobrązowe z podkładami; każda przetwórnia ma własny kolor dachu (tartak miodowy, huta rdzawoczerwona, elektrownia grafitowa, młyn kremowy); sygnatura: ładunek widoczny na pakach ciężarówek i platformach wagonów (bale, deski, węgiel, ruda) i dym z kominów; every figure drawn, no emoji, no plain circles.
- References: Islanders (styl — pastelowa wyspa low-poly, miękkie światło), Mini Motorways *(guessed)* (rosnące miasto i korki jako problem do rozwiązania), OpenTTD *(guessed)* (łańcuchy towarów, trasy od-do, kolej).
- View: 3D, kamera ortograficzna (prawdziwy rzut izometryczny) · Camera: ok. 35° z góry, przesuwanie, zoom, obrót o 90°.

## First minute
Losowa wyspa, małe miasto z kilkoma ulicami, las i tartak z ikonką braku drewna. Licznik: 6:00, poniedziałek. Dymek: „Kliknij las, potem tartak”. Gracz klika — rysuje się linia trasy, wyjeżdża pierwsza ciężarówka, widać jak ładuje bale, jedzie ulicą między autami mieszkańców i rozładowuje w tartaku. Tartak rusza (dym z komina), rośnie stos desek. Cel: „Dostarcz 20 desek do miasta” — gracz robi drugą trasę tartak → miasto i za każdy kurs nad miastem unosi się +$. Ok. 7:30 zaczyna się poranny szczyt: ulice gęstnieją, ciężarówki stają w korku — pierwszy moment, gdy widać, że miasto żyje i trzeba coś z tym zrobić.

## Challenge
Po ok. 3–4 minutach utrzymanie ciężarówek zaczyna zjadać zysk, a nowo odblokowana przetwórnia (np. kopalnia węgla) pojawia się daleko, po drugiej stronie miasta. Szczyty 7–9 i 16–18 zapychają centrum — gracz omija je inną trasą, buforem magazynowym albo koleją. Brak przegranej: przy pustej kasie po prostu nie można nic kupić *(inferred (strong))*. Z czasem miasto rośnie (więcej aut), a nowe łańcuchy wymagają dowozu dwóch towarów naraz (ruda + węgiel) — proporcje do zbalansowania.

## Core loop
- Wyznaczasz trasę od-do (ciężarówka, później pociąg) → pojazd sam jeździ w kółko po drogach/torach.
- Przetwórnie zamieniają towar w droższy towar; dostawa do miasta/sklepu/elektrowni = pieniądze.
- Za pieniądze kupujesz węzły drzewka inwestycji: nowe łańcuchy, magazyny, autobusy pracownicze, kolej, większe pojazdy.
- Miasto rośnie, w szczycie korki blokują trasy → patrzysz, znajdujesz wąskie gardło, poprawiasz.
- Leads: tycoon prowadzi pieniądze, drzewko i cele; transport prowadzi trasy, przepływ towarów i znaki zatorów; symulacja miasta (czas, szczyty, korki, rozrost) — z twoich słów.
- Skeleton: trasy/pojazdy ↔ drogi/korki ↔ czas/szczyty ↔ rozrost miasta ↔ przetwórnie/łańcuchy ↔ ekonomia ↔ drzewko inwestycji.

## Goal & fail state
- Odblokować i uruchomić wszystkie łańcuchy (aż do narzędzi, okien i stali) i dojść do wartości firmy „Imperium transportowe” *(guessed — liczba do strojenia)*; potem gra toczy się dalej.
- Brak przegranej (you said).

## Features
- [x] Losowa mapa izometryczna nad morzem chmur, inna w każdej grze (seed 0 = losowy): teren, las, miasto startowe z siatką dróg
- [x] Mapa się rozrasta: chmury cofają się co dzień i z każdą inwestycją, odsłaniając nowe ziemie
- [x] Losowo rozmieszczone przetwórnie; nowe pojawiają się wraz z odblokowaniem łańcucha, a z czasem losowo kolejne źródła i zakłady otwartych łańcuchów (kilka lasów, tartaków…)
- [x] Osiedla: przy nowych zakładach powstają osiedla z domami i przystankiem; rosną same i od chleba/mebli; autobus wozi ludzi z osiedla do zakładu lub do innego osiedla/miasta
- [x] Trasy od-do: klik źródło → klik cel; ciężarówka szuka drogi po sieci ulic
- [x] Widoczny ładunek na pojazdach, stany magazynów nad budynkami, ikony braku wejścia / pełnego wyjścia
- [x] Zegar i dni; auta mieszkańców jeżdżą dom↔praca, więcej rano i po południu, i tworzą korki (bez plakietki szczytu i licznika korków na ekranie)
- [x] Rozrost miasta: nowe domy i ulice dobudowują się z czasem
- [x] Drzewko inwestycji: 7 łańcuchów + ulepszenia — magazyn buforowy, autobus pracowniczy (+wydajność przetwórni), większa ciężarówka, mały pojazd dostawczy, kolej
- [x] Kolej: stawiasz dwie stacje, tory kładą się same (koszt za kafel), pociąg wozi dużo naraz; na przejazdach auta czekają
- [x] Pieniądze: przychód i koszty na ekranie ze źródłami, +$ unosi się z miejsca dostawy, podsumowanie dnia
- [x] Cele: bliski / dzienny / główny zawsze na ekranie, „dzwonek” po ukończeniu

After play: usuń info o godzinie szczytu i postępie korka. Zamiast wody i wyspy stwórz chmury. Wraz z postępem i pojawianiem się nowych placówek twórz wokół nich domy, aby też tworzyć transport ludzi. Miasta też mogą się powiększać. Pojawianie się punktów- tartaków, magazynów i innych przedsiębiorstw, dróg i domów ma być generowane losowo co grę. Z czasem ma pojawiać się więcej niż jedno źródło i przedsiębiorstwo a mapa ma się rozrastać.

Łańcuchy (5 twoich + 3 nowe, zazębione):
1. Drewno: Las → Tartak (deski) → Miasto; później deski → Meblarnia (meble) → Miasto
2. Węgiel: Kopalnia węgla → Elektrownia (prąd = stały dochód)
3. Stal: Kopalnia rudy → Zsyp rudy → Huta (ruda + węgiel → żelazo) → Stalownia (stal)
4. Narzędzia: Stal → Narzędziownia → małym pojazdem do Meblarni (+wydajność) lub do Sklepu budowlanego
5. Nowy — Żywność: Farma (zboże) → Młyn (mąka) → Piekarnia (mąka + drewno na opał → chleb) → Miasto (chleb przyspiesza rozrost miasta)
6. Nowy — Cement: Kamieniołom → Cementownia (kamień + węgiel → cement) → Sklep budowlany (dostawy dobudowują miastu dzielnice)
7. Nowy — Szkło i okna: Piaskownia → Huta szkła (piasek + węgiel → szkło) → Stolarnia okien (szkło + deski → okna) → Sklep budowlany

## Your systems
- trasy od-do po losowych drogach — in the slice
- losowa mapa i losowe przetwórnie — in the slice
- rozrastające się miasto i drogi — in the slice
- drzewko inwestycyjne (magazyn, autobus pracowniczy, nowe łańcuchy) — in the slice
- samochody osobowe i korki — in the slice
- czas i godziny szczytu — in the slice
- chmury zamiast wody, rozrastająca się mapa — in the slice
- osiedla przy zakładach i przewóz ludzi — in the slice
- losowe nowe źródła i zakłady z czasem — in the slice
- kolej — in the slice
- łańcuchy coraz bardziej zaawansowane (7 łańcuchów) — in the slice
- przegrana — later

## Out of scope
- Transport wodny i lotniczy: add it as a feature
- Przegrana / bankructwo: change it after play
- Zapis gry między sesjami: change it after play *(guessed)*
- Ręczne budowanie dróg przez gracza: change it after play *(guessed)*

## Build order
1. Wycinek: wyspa + miasto z ruchem i szczytami + łańcuch drewna z trasami od-do + pieniądze i cel.
2. Drzewko inwestycji, węgiel/elektrownia, magazyn i autobus.
3. Kolej, ruda → żelazo → stal → narzędzia, żywność, cement, szkło — wszystkie łańcuchy.
4. Rozrost miasta, strojenie liczb w config.js.

## Keep
