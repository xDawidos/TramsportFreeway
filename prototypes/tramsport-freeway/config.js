// PROTOTYPE - NOT FOR PRODUCTION
// Question: Czy wyznaczanie tras i usuwanie korków w rosnącym mieście przez 15–20 minut jest satysfakcjonujące, a drzewko inwestycji ciągle daje następną rzecz do odblokowania?
// Date: 2026-12-08
// Every tuning value lives here, each with value, min, max and step. The game reads them live
// through tune.<name> (index.html); the tweak panel, an add-on, writes them back here.
window.CONFIG = {
  seed: 0, // every gameplay random call reads rng(), seeded from this (or ?seed= in the address); 0 = a new random map each game
  volume: { value: 0.5, min: 0, max: 1, step: 0.05 },

  // ---- Time ------------------------------------------------------------------------------
  sec_per_hour: { value: 6, min: 2, max: 20, step: 0.5 },        // real seconds per game hour at 1x
  start_hour: { value: 6, min: 0, max: 23, step: 1 },            // clock at the start of a map

  // ---- Money -----------------------------------------------------------------------------
  start_money: { value: 15000, min: 0, max: 100000, step: 500 },  // $
  dist_bonus_tiles: { value: 30, min: 5, max: 100, step: 1 },     // pay x2 at this many tiles of distance
  price_scale: { value: 1.4, min: 0.2, max: 4, step: 0.05 },        // multiplies every cargo price
  goal_value: { value: 250000, min: 20000, max: 1000000, step: 10000 }, // company value for the main goal ($)
  daily_goal_base: { value: 1500, min: 0, max: 20000, step: 100 },// $ the first daily goal asks
  daily_goal_growth: { value: 0.25, min: 0, max: 2, step: 0.05 }, // +25% a day

  // ---- Vehicles ---------------------------------------------------------------------------
  truck_cost: { value: 2500, min: 0, max: 20000, step: 100 },     // $
  truck_cap: { value: 10, min: 1, max: 60, step: 1 },             // units
  truck_speed: { value: 1.7, min: 0.3, max: 6, step: 0.1 },       // tiles / game-second at 1x
  truck_upkeep: { value: 200, min: 0, max: 3000, step: 10 },      // $ per day
  bigtruck_cost: { value: 4500, min: 0, max: 30000, step: 100 },
  bigtruck_cap: { value: 22, min: 1, max: 80, step: 1 },
  bigtruck_speed: { value: 1.4, min: 0.3, max: 6, step: 0.1 },
  bigtruck_upkeep: { value: 330, min: 0, max: 3000, step: 10 },
  van_cost: { value: 1800, min: 0, max: 20000, step: 100 },
  van_cap: { value: 5, min: 1, max: 40, step: 1 },
  van_speed: { value: 2.5, min: 0.3, max: 6, step: 0.1 },
  van_upkeep: { value: 150, min: 0, max: 3000, step: 10 },
  tir_cost: { value: 7000, min: 0, max: 40000, step: 100 },       // a TIR: tractor and semi-trailer, twice a truck's load
  tir_cap: { value: 20, min: 1, max: 120, step: 1 },
  tir_speed: { value: 1.35, min: 0.3, max: 6, step: 0.05 },
  tir_upkeep: { value: 380, min: 0, max: 4000, step: 10 },
  bus_cost: { value: 3000, min: 0, max: 20000, step: 100 },
  bus_cap: { value: 20, min: 1, max: 60, step: 1 },               // workers
  bus_speed: { value: 1.8, min: 0.3, max: 6, step: 0.1 },
  bus_upkeep: { value: 200, min: 0, max: 3000, step: 10 },
  train_cost: { value: 8000, min: 0, max: 100000, step: 500 },   // $ for the locomotive; the player adds wagons
  wagon_cost: { value: 2000, min: 0, max: 30000, step: 100 },     // $ per wagon
  wagon_cap: { value: 20, min: 1, max: 100, step: 1 },            // units one wagon carries
  start_wagons: { value: 3, min: 1, max: 12, step: 1 },           // wagons picked when a train line is first made
  max_wagons: { value: 8, min: 1, max: 16, step: 1 },             // most wagons behind one locomotive
  train_speed: { value: 3.2, min: 0.5, max: 10, step: 0.1 },
  train_upkeep: { value: 900, min: 0, max: 10000, step: 50 },
  track_cost: { value: 70, min: 0, max: 1000, step: 5 },          // $ per rail tile
  station_cost: { value: 1500, min: 0, max: 20000, step: 100 },   // $ per station
  load_rate: { value: 4, min: 1, max: 60, step: 0.5 },            // units per game-second at one loading place
  max_wait: { value: 6, min: 0, max: 30, step: 0.5 },             // game-seconds a vehicle waits for a full load
  min_load: { value: 0.5, min: 0, max: 1, step: 0.05 },           // share of a load a vehicle leaves with after max_wait
  sell_back: { value: 0.6, min: 0, max: 1, step: 0.05 },          // share of the price back when a vehicle is sold

  // ---- Industries ---------------------------------------------------------------------------
  prod_scale: { value: 0.667, min: 0.2, max: 5, step: 0.001 },        // multiplies every production rate
  store_cap: { value: 30, min: 5, max: 300, step: 5 },           // units an industry holds per cargo
  locked_sale: { value: 0.35, min: 0, max: 1, step: 0.05 },        // share of the price a plant gets selling on the spot a product still locked in the tree (flour before Zywnosc I)
  locked_sale_at: { value: 10, min: 1, max: 100, step: 1 },       // units it gathers before such a sale
  storage_mult: { value: 3, min: 1, max: 10, step: 0.5 },        // Zsyp rudy multiplies the mine's storage
  garage_long: { value: 3, min: 2, max: 4, step: 1 },            // a garage's long side, tiles (it turns with R)
  garage_short: { value: 2, min: 1, max: 3, step: 1 },           // a garage's short side, tiles
  garage_cost: { value: 3000, min: 0, max: 30000, step: 250 },    // a garage built in a town; road vehicles are bought there
  wh_cost: { value: 4000, min: 0, max: 30000, step: 250 },        // a warehouse built in a town
  wh_cap: { value: 60, min: 10, max: 400, step: 5 },              // units of each good a warehouse holds (×2 at level 2, ×3 at level 3)
  wh_slots: { value: 3, min: 1, max: 8, step: 1 },                // kinds of goods after the first upgrade (level 1 holds one)
  wh_up1_cost: { value: 6000, min: 0, max: 50000, step: 250 },    // upgrade 1: more kinds and room
  wh_up2_cost: { value: 14000, min: 0, max: 80000, step: 250 },   // upgrade 2: ×3 room for each good
  wh_trucks: { value: 2, min: 0, max: 8, step: 1 },               // a warehouse's own trucks, bought with it (truck_cost each), fetching the goods the player marks
  debt_step: { value: 1500, min: 100, max: 20000, step: 100 },    // each this much of debt stops one more truck (the newest first)
  demolish_refund: { value: 0.5, min: 0, max: 1, step: 0.05 },   // share of a building's cost (with upgrades) paid back when it is pulled down
  mood_base: { value: 50, min: 0, max: 100, step: 1 },            // a town's mood before what follows
  mood_needs: { value: 35, min: 0, max: 100, step: 1 },           // added when yesterday's needs were all met (in part when part)
  mood_bus: { value: 10, min: 0, max: 50, step: 1 },              // added while a bus serves the town
  mood_jam: { value: 6, min: 0, max: 100, step: 0.5 },            // lost per unit of average jam on its streets
  mood_jam_max: { value: 25, min: 0, max: 100, step: 1 },         // most a jam can take
  mood_tower: { value: 1.5, min: 0, max: 10, step: 0.1 },         // lost per tower block (noise)
  mood_hwy: { value: 0.5, min: 0, max: 10, step: 0.1 },           // lost per motorway tile in the town (noise)
  mood_noise_max: { value: 15, min: 0, max: 100, step: 1 },       // most noise can take
  signal_cost: { value: 300, min: 0, max: 5000, step: 50 },       // a rail signal
  loop_cost: { value: 1200, min: 0, max: 20000, step: 100 },      // a passing loop over three straight rail tiles
  music_volume: { value: 0.35, min: 0, max: 1, step: 0.05 },      // relaxing background music
  zoom_min: { value: 3, min: 1, max: 10, step: 0.5 },             // closest camera zoom (half the screen height in tiles)
  zoom_max: { value: 45, min: 20, max: 120, step: 1 },            // farthest camera zoom
  zoom_step: { value: 1.25, min: 1.05, max: 2, step: 0.05 },      // how much one press of + or - zooms
  wh_range: { value: 7, min: 2, max: 30, step: 1 },               // tiles out from its walls, each way, its trucks fetch from
  wh_truck_ups: { value: 3, min: 0, max: 8, step: 1 },            // upgrades that add one own truck each
  wh_truck_up_cost: { value: 5000, min: 0, max: 50000, step: 250 },// first truck upgrade; the next ones cost 2×, 3×
  wh_range_ups: { value: 3, min: 0, max: 8, step: 1 },            // upgrades that widen the reach
  wh_range_step: { value: 3, min: 1, max: 10, step: 1 },          // tiles each reach upgrade adds
  wh_range_up_cost: { value: 4000, min: 0, max: 50000, step: 250 },// first reach upgrade; the next ones cost 2×, 3×
  wh_pay: { value: 0.3, min: 0, max: 1, step: 0.05 },             // share of the price paid for a delivery into a warehouse (from a plant, not from another warehouse)
  garage_slots: { value: 6, min: 1, max: 40, step: 1 },           // vehicles one garage holds: idle ones and those out on routes
  depot_cost: { value: 2000, min: 0, max: 30000, step: 100 },     // a small bus depot, 1x1
  depot_big_cost: { value: 4500, min: 0, max: 40000, step: 100 }, // a large bus depot, 2x1 or 1x2
  depot_up_cost: { value: 2500, min: 0, max: 30000, step: 100 },  // the depot's upgrade
  depot_slots: { value: 2, min: 1, max: 20, step: 1 },            // buses a small depot holds
  depot_up_slots: { value: 5, min: 1, max: 20, step: 1 },         // ... after its upgrade
  depot_big_slots: { value: 7, min: 1, max: 30, step: 1 },        // buses a large depot holds
  depot_big_up_slots: { value: 9, min: 1, max: 30, step: 1 },     // ... after its upgrade
  deposit_units: { value: 260, min: 20, max: 3000, step: 10 },    // units taken out of a mine, forest or farm (on average, never shown) before its deposit spreads one more tile
  deposit_bonus: { value: 0.15, min: 0, max: 1, step: 0.01 },     // production for each tile the deposit spread
  deposit_max: { value: 6, min: 0, max: 20, step: 1 },            // most tiles a deposit spreads
  selfup_min: { value: 40, min: 1, max: 500, step: 1 },           // deliveries into a plant before it enlarges itself: fewest...
  selfup_max: { value: 90, min: 1, max: 800, step: 1 },           // ...and most (drawn at random, never shown); the second time ×1.6
  selfup_bonus: { value: 0.4, min: 0, max: 2, step: 0.05 },       // production for each time it enlarged itself
  selfup_levels: { value: 2, min: 0, max: 5, step: 1 },
  bed_bonus: { value: 0.25, min: 0, max: 1, step: 0.05 },         // each Większa paka investment adds this share to every truck's load
  load_slots: { value: 1, min: 1, max: 4, step: 1 },              // trucks a plant loads at once without a loading station
  station_cost: { value: 2500, min: 0, max: 30000, step: 250 },   // a 2x1 loading station beside a plant
  station_slots: { value: 2, min: 1, max: 6, step: 1 },           // trucks it loads at once
  station_up_cost: { value: 3500, min: 0, max: 30000, step: 250 },// upgrade: one more truck at once
  station_up_slots: { value: 3, min: 1, max: 8, step: 1 },        // trucks at once after that upgrade
  load_up_cost: { value: 2000, min: 0, max: 30000, step: 250 },   // faster loading: level 1 costs this, level 2 twice, level 3 three times
  load_up_bonus: { value: 0.2, min: 0, max: 1, step: 0.05 },      // each faster-loading level loads this much faster
  load_up_levels: { value: 3, min: 0, max: 6, step: 1 },
  yard_cost: { value: 600, min: 0, max: 10000, step: 50 },        // a plant's own store, per tile (1x1 to 2x2)
  yard_store: { value: 25, min: 0, max: 200, step: 5 },           // units of room each store tile adds to the plant
  park_cost: { value: 800, min: 0, max: 10000, step: 50 },        // a 1x1 car park beside a garage
  loan_step: { value: 5000, min: 500, max: 50000, step: 500 },     // one bank loan, and one repayment, in $
  loan_max: { value: 40000, min: 0, max: 500000, step: 1000 },     // the bank lends this much, plus loan_value_share of the company's value
  loan_value_share: { value: 0.5, min: 0, max: 2, step: 0.05 },
  loan_rate: { value: 0.01, min: 0, max: 0.1, step: 0.001 },       // interest a day on what is owed
  fuel_stations: { value: 6, min: 0, max: 30, step: 1 },           // simulation: public fuel stations on the map
  fuel_per_tile: { value: 0.006, min: 0, max: 0.05, step: 0.001 }, // simulation: share of a tank a road vehicle burns per tile
  fuel_low: { value: 0.3, min: 0.05, max: 0.9, step: 0.05 },       // below this a vehicle calls at a fuel station on its next trip
  fuel_fill_cost: { value: 140, min: 0, max: 2000, step: 10 },     // $ for a full tank of an open truck; bigger vehicles pay more
  fuel_own_mult: { value: 0.6, min: 0, max: 1, step: 0.05 },       // price at a garage's own station, as a share of the public one
  fuel_empty_speed: { value: 0.35, min: 0.05, max: 1, step: 0.05 },// speed of a vehicle with an empty tank
  brk_base: { value: 0.003, min: 0, max: 0.1, step: 0.001 },       // simulation: chance an hour a driving vehicle breaks down
  brk_per_day: { value: 0.0007, min: 0, max: 0.01, step: 0.0001 }, // ... plus this for every day of its age
  brk_hours: { value: 3, min: 0.5, max: 24, step: 0.5 },           // game hours a breakdown stops it
  brk_cost: { value: 180, min: 0, max: 3000, step: 10 },           // $ a repair
  age_upkeep: { value: 0.01, min: 0, max: 0.2, step: 0.005 },      // upkeep rises by this share for every day of age
  age_sell: { value: 0.03, min: 0, max: 0.2, step: 0.005 },        // resale value falls by this share a day of age
  fuelst_cost: { value: 2000, min: 0, max: 20000, step: 100 },     // a garage's own fuel station (1x1)
  repair_cost: { value: 2500, min: 0, max: 20000, step: 100 },     // a garage's repair shop (1x1)
  repair_brk_mult: { value: 0.5, min: 0, max: 1, step: 0.05 },     // breakdown chance of vehicles from a garage with a repair shop
  repair_time_mult: { value: 0.35, min: 0.05, max: 1, step: 0.05 },// their repairs take this share of the time
  // Water: ports (2x2 on a shore, anywhere) and ships between them.
  port_cost: { value: 3000, min: 0, max: 30000, step: 100 },       // $ a port
  port_cap: { value: 80, min: 10, max: 500, step: 5 },             // units a port holds of each good
  ship_cost: { value: 9000, min: 0, max: 100000, step: 500 },      // $ a ship
  ship_cap: { value: 60, min: 5, max: 300, step: 5 },              // units a ship carries
  ship_speed: { value: 1.2, min: 0.2, max: 6, step: 0.1 },         // tiles / game-second at 1x
  ship_upkeep: { value: 450, min: 0, max: 5000, step: 10 },        // $ per day
  ship_pay: { value: 0.35, min: 0, max: 2, step: 0.05 },           // share of a good's price paid for carrying it port to port
  // Villages discovered behind the clouds, with no road to them.
  discover_chance: { value: 0.3, min: 0, max: 1, step: 0.05 },     // chance a day the clouds uncover one (when they uncover land)
  discover_gap: { value: 9, min: 3, max: 30, step: 1 },            // tiles at least from other towns
  discover_max: { value: 6, min: 0, max: 20, step: 1 },            // at most this many towns besides the start before discovery stops
  // Day and night: only the look, nothing in the economy.
  night_depth: { value: 0.85, min: 0, max: 1, step: 0.05 },        // how dark the night gets
  // Bus stops.
  stop_cost: { value: 300, min: 0, max: 5000, step: 10 },          // $ a stop
  stop_dwell: { value: 1.2, min: 0, max: 10, step: 0.1 },          // game-seconds a bus stands at a stop it passes
  stop_bus_bonus: { value: 0.15, min: 0, max: 1, step: 0.05 },     // more passengers per stop in the town
  stop_bus_max: { value: 0.6, min: 0, max: 3, step: 0.05 },        // at most this much more
  mood_stop: { value: 3, min: 0, max: 20, step: 1 },               // mood per stop in a town with a bus line
  mood_stop_max: { value: 9, min: 0, max: 40, step: 1 },           // at most this much mood from stops
  // The quickest way: vehicles look again while driving when the way ahead jams.
  route_recheck: { value: 4, min: 0.5, max: 30, step: 0.5 },       // game-seconds between looks
  route_jam_trigger: { value: 4, min: 0.5, max: 30, step: 0.5 },   // how busy the next ten tiles must be to look
  // Bus lines (stops on streets).
  stop_reach: { value: 1, min: 0, max: 4, step: 1 },               // tiles each way a stop serves plants (1: a 3x3 square)
  line_min_stops: { value: 3, min: 2, max: 8, step: 1 },           // stops a line needs at least
  bus_pay: { value: 1, min: 0, max: 5, step: 0.05 },               // fare share of a passenger's price
  // Simulation: fuel price and stock.
  fuel_price_vol: { value: 0.08, min: 0, max: 0.5, step: 0.01 },   // how much the fuel price moves a day, at most
  fuel_price_min: { value: 0.6, min: 0.1, max: 1, step: 0.05 },    // lowest price, share of the base
  fuel_price_max: { value: 1.8, min: 1, max: 5, step: 0.05 },      // highest price, share of the base
  fuel_store_max: { value: 40, min: 0, max: 400, step: 5 },        // truck tanks a garage's own station holds
  // Simulation: inspections.
  insp_days: { value: 7, min: 1, max: 60, step: 1 },               // days between inspections
  insp_late_mult: { value: 0.25, min: 0, max: 3, step: 0.05 },     // breakdowns rise by this much for each day late
  insp_cost: { value: 220, min: 0, max: 5000, step: 10 },          // $ an inspection
  insp_time: { value: 4, min: 0, max: 60, step: 0.5 },             // game-seconds it stands in the garage
  insp_shop_mult: { value: 0.6, min: 0.1, max: 1, step: 0.05 },    // price share with a repair shop
  // Simulation: contracts.
  contract_day: { value: 2, min: 1, max: 30, step: 1 },            // first day they come
  contract_every: { value: 10, min: 1, max: 72, step: 1 },         // game hours between offers, about
  contract_max: { value: 3, min: 0, max: 10, step: 1 },            // open at once at most
  contract_amt: { value: 60, min: 10, max: 500, step: 5 },         // units ordered, about
  contract_offer_h: { value: 8, min: 1, max: 72, step: 1 },        // game hours an offer waits to be taken
  contract_hours: { value: 30, min: 4, max: 200, step: 1 },        // game hours to deliver
  contract_bonus: { value: 0.8, min: 0, max: 5, step: 0.05 },      // bonus, share of the goods' price
  contract_fine: { value: 0.4, min: 0, max: 5, step: 0.05 },       // penalty, share of the goods' price
  // Simulation: the rival company.
  rival_day: { value: 6, min: 1, max: 60, step: 1 },               // the day it comes
  rival_every: { value: 10, min: 1, max: 72, step: 1 },            // game hours between its new routes, about
  rival_routes: { value: 6, min: 0, max: 30, step: 1 },            // routes it opens at most
  rival_trucks: { value: 2, min: 1, max: 6, step: 1 },             // trucks on each of its routes
  rival_money: { value: 20000, min: 0, max: 200000, step: 1000 },  // its money at the start
  rival_reach: { value: 30, min: 8, max: 100, step: 1 },           // longest route it opens, tiles
  // Sounds.
  horn_zoom: { value: 9, min: 3, max: 45, step: 0.5 },             // camera closer than this hears horns in jams
  horn_gap: { value: 2.5, min: 0.5, max: 20, step: 0.5 },          // seconds between horns, about
  park_slots: { value: 4, min: 1, max: 20, step: 1 },             // vehicles each car park adds to its garage
  gate_cost: { value: 1500, min: 0, max: 20000, step: 100 },      // a company gate (1x1) beside a plant
  gate_rate: { value: 8, min: 1, max: 100, step: 1 },             // units an hour one gate link passes for each good
  gate_pay: { value: 0.6, min: 0, max: 1, step: 0.05 },           // share of the delivery price paid for goods passed through gates
  silo_cost: { value: 3000, min: 0, max: 30000, step: 250 },      // a grain silo built in a town: a warehouse for grain only
  silo_cap: { value: 120, min: 10, max: 800, step: 10 },          // grain a silo holds (×2 at level 2, ×3 at level 3)
  silo_up1_cost: { value: 4000, min: 0, max: 50000, step: 250 },  // silo upgrade 1: more room
  silo_up2_cost: { value: 10000, min: 0, max: 80000, step: 250 }, // silo upgrade 2: ×3 room
  chute_cost: { value: 3500, min: 0, max: 20000, step: 100 },    // $ for a Zsyp rudy on an ore mine
  workers_bonus: { value: 0.6, min: 0, max: 3, step: 0.05 },     // +60% production with a full crew
  workers_decay: { value: 1.5, min: 0, max: 10, step: 0.1 },     // workers going home per hour
  tools_bonus: { value: 0.5, min: 0, max: 3, step: 0.05 },       // furniture +50% with tools in stock

  // ---- Town and traffic --------------------------------------------------------------------
  car_rate: { value: 0.2, min: 0, max: 1, step: 0.001 },          // cars per inhabitant per hour at rush peak
  bus_car_cut: { value: 0.3, min: 0, max: 0.3, step: 0.05 },      // share of cars buses take off the streets with every house in reach of a stop on a line (cars stay at least 70%)
  fork_speed: { value: 0.9, min: 0.1, max: 4, step: 0.1 },       // forklifts on inner roads, tiles per game-second (only for the look)
  fork_per_tiles: { value: 4, min: 1, max: 20, step: 1 },        // one forklift for this many tiles of inner road (at most 3 on one road)
  car_speed: { value: 2.0, min: 0.3, max: 6, step: 0.1 },
  max_cars: { value: 260, min: 0, max: 800, step: 10 },
  night_traffic: { value: 0.05, min: 0, max: 1, step: 0.01 },     // share of peak at night
  day_traffic: { value: 0.3, min: 0, max: 1, step: 0.01 },        // share of peak midday
  junction_hold: { value: 0.32, min: 0.05, max: 1, step: 0.01 },  // tiles of box at a crossing one vehicle holds
  junction_capacity: { value: 1, min: 1, max: 4, step: 1 },       // vehicles inside a crossing at once
  path_traffic: { value: 0.6, min: 0, max: 5, step: 0.1 },        // company routes: extra cost of a tile per vehicle on it
  path_light: { value: 0.8, min: 0, max: 5, step: 0.1 },          // extra cost of a crossing with lights
  path_cross: { value: 0.3, min: 0, max: 5, step: 0.1 },          // extra cost of a plain crossing
  path_recheck: { value: 2, min: 0.5, max: 20, step: 0.5 },       // game-seconds a stuck company vehicle waits before it looks for a better way
  gap: { value: 0.42, min: 0.1, max: 1, step: 0.01 },             // tiles between vehicles in a queue
  road_cost: { value: 100, min: 0, max: 2000, step: 10 },         // $ for each piece of road the player builds
  sign_cost: { value: 50, min: 0, max: 1000, step: 10 },          // $ for a road sign
  roundabout_cost: { value: 500, min: 0, max: 5000, step: 50 },   // $ for a roundabout on a crossing
  road_build_min: { value: 5, min: 1, max: 60, step: 1 },        // game-seconds, shortest, for each piece of a road the game plans itself (one piece at a time)
  road_build_max: { value: 10, min: 1, max: 120, step: 1 },       // and longest; each piece draws a time between the two
  hwy_cost: { value: 200, min: 0, max: 5000, step: 10 },          // $ for each piece of motorway the player builds
  hwy_speed: { value: 1.7, min: 1, max: 4, step: 0.1 },           // vehicles drive this many times faster on the motorway
  ramp_cost: { value: 1500, min: 0, max: 20000, step: 100 },      // $ for a motorway junction (2x3, 3x2 or 3x3)
  bridge_cost: { value: 300, min: 0, max: 5000, step: 10 },       // $ extra for each road or motorway piece over water (a bridge)
  viaduct_cost: { value: 600, min: 0, max: 10000, step: 50 },     // $ for a viaduct: a road over the motorway (roads never cross it on the level)
  roadwork_every: { value: 25, min: 3, max: 300, step: 1 },       // game-seconds (on average) between new roadworks in towns
  roadwork_min: { value: 5, min: 1, max: 60, step: 1 },           // shortest roadworks, game-seconds
  roadwork_max: { value: 20, min: 1, max: 120, step: 1 },         // longest roadworks, game-seconds
  roadwork_count: { value: 2, min: 0, max: 8, step: 1 },          // most roadworks open at once
  light_jam: { value: 24, min: 1, max: 240, step: 1 },            // game-seconds of waiting at a crossing that make the town put up lights
  light_every: { value: 3, min: 1, max: 24, step: 1 },            // game hours between the town's looks at its crossings
  light_green: { value: 3, min: 1, max: 15, step: 0.5 },          // game-seconds of green for each direction
  light_capacity: { value: 2, min: 1, max: 6, step: 1 },          // vehicles inside a crossing with lights
  roundabout_capacity: { value: 3, min: 1, max: 8, step: 1 },     // vehicles inside a roundabout at once
  growth_per_hour: { value: 0.35, min: 0, max: 5, step: 0.05 },   // town growth points per hour on its own
  growth_per_bread: { value: 0.08, min: 0, max: 2, step: 0.01 },  // points per loaf
  growth_per_material: { value: 0.12, min: 0, max: 2, step: 0.01 },// points per cement / window / tool at the shop
  growth_per_planks: { value: 0.02, min: 0, max: 1, step: 0.01 },
  house_people: { value: 6, min: 1, max: 30, step: 1 },           // inhabitants per floor (and per household: a block has 4 to a floor)
  need_scale: { value: 1, min: 0.1, max: 5, step: 0.05 },         // multiplies the goods a town needs each day to move up (data.js TOWN_TIERS)
  town_pop_scale: { value: 1, min: 0.2, max: 5, step: 0.05 },     // multiplies the population ceiling of each town size
  growth_per_need: { value: 0.03, min: 0, max: 1, step: 0.005 },  // growth points per unit of a good the town needs
  met_growth: { value: 1.6, min: 1, max: 5, step: 0.1 },          // a town whose needs were met yesterday grows this many times faster
  house_rebuild: { value: 0.25, min: 0, max: 1, step: 0.05 },     // share of growth steps that rebuild a house into a bigger one
  market_demand: { value: 75, min: 5, max: 2000, step: 5 },      // units of each good one market takes a day (×0.6 to ×1.5 at random, more in bigger towns)
  market_tier_bonus: { value: 0.4, min: 0, max: 2, step: 0.05 },  // each town size adds this share to its markets' daily room
  second_market_tier: { value: 3, min: 1, max: 5, step: 1 },      // the town size (0 Osada .. 5 Metropolia) that opens a second market

  // ---- World ---------------------------------------------------------------------------------
  map_size: { value: 144, min: 64, max: 176, step: 8 },           // tiles a side of the whole world under the clouds (new map)
  land_start: { value: 19, min: 10, max: 40, step: 1 },           // radius of the land out of the clouds at the start
  land_per_day: { value: 2.5, min: 0, max: 10, step: 0.5 },       // the clouds draw back this many tiles each day
  land_per_unlock: { value: 2, min: 0, max: 10, step: 0.5 },      // and this much with every investment
  land_max: { value: 68, min: 20, max: 84, step: 1 },             // the land stops growing at this radius
  spawn_every: { value: 14, min: 2, max: 72, step: 1 },           // game hours (on average) between new random sources and plants
  max_per_type: { value: 4, min: 1, max: 10, step: 1 },           // most copies of one kind of building
  village_chance: { value: 0.65, min: 0, max: 1, step: 0.05 },    // chance a new plant gets a village beside it
  village_gap: { value: 9, min: 4, max: 30, step: 1 },            // villages stay this far from other towns
  village_growth: { value: 0.12, min: 0, max: 2, step: 0.01 },    // a village's own growth points per hour
  village_houses: { value: 5, min: 1, max: 20, step: 1 },         // houses a new village starts with
  town_reserve: { value: 11, min: 6, max: 20, step: 1 },          // industries stay this far from the town centre
  far_step: { value: 2, min: 0, max: 10, step: 1 },               // each unlock places industries this much further out
  coast_r: { value: 50, min: 16, max: 80, step: 1 },              // beyond this (noisy) distance from the centre the land gives way to the sea
  island_chance: { value: 0.28, min: 0, max: 0.6, step: 0.02 },   // how much of the sea is islands
  lake_chance: { value: 0.22, min: 0, max: 0.5, step: 0.02 },     // how much of the inland is lakes
  river_count: { value: 1, min: 0, max: 3, step: 1 },             // rivers, one tile wide, across the whole map
};
