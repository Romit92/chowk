// Chowk API — Node 20+, no framework. Catalogue, shows, seat inventory, bookings, admin writes.
// Env: MONGODB_URI (required), DB_NAME (default chowk), PORT (Render sets it).
const http = require('http');
const crypto = require('crypto');
const { MongoClient } = require('mongodb');

const SEED = {"districts":[{"id":"bhubaneswar","name":"Bhubaneswar","state":"Odisha","tier":2,"note":"Capital region","blurb":"Twin-city screens, Odissi, and the best street food in the east."},{"id":"cuttack","name":"Cuttack","state":"Odisha","tier":2,"note":"Millennium city","blurb":"Silver city. Old halls, new multiplexes, big Friday crowds."},{"id":"bengaluru","name":"Bengaluru","state":"Karnataka","tier":1,"note":"Metro","blurb":"Every format, every language, every night of the week."},{"id":"rourkela","name":"Rourkela","state":"Odisha","tier":3,"note":"Steel city","blurb":"One big screen town that still queues up on release day."},{"id":"patna","name":"Patna","state":"Bihar","tier":2,"note":"Capital region","blurb":"Multiplexes on Bailey Road, chaat after the late show."}],"films":[{"id":"kalinga","kind":"film","title":"Kalinga","kicker":"Odia · Epic","langs":["Odia","Hindi"],"formats":["2D","IMAX"],"cert":"U/A","runtime":161,"score":9.1,"genres":["Historical","Drama"],"palette":["#f2803c","#7a1f0a","#140806"],"motif":"arc","synopsis":"A mason’s daughter takes up her father’s unfinished temple and the kingdom that abandoned it. Shot on 65mm across coastal Odisha, with a score recorded live at the Konark amphitheatre.","cast":["Ananya Das","Bibhu Nayak","Rukmini Patra"],"director":"S. K. Mohapatra","districts":["bhubaneswar","cuttack","bengaluru","rourkela","patna"],"languages":3},{"id":"ratri","kind":"film","title":"Ratri","kicker":"Hindi · Thriller","langs":["Hindi"],"formats":["2D","4DX"],"cert":"A","runtime":128,"score":8.4,"genres":["Thriller","Horror"],"palette":["#9a7bf0","#241a4a","#08060f"],"motif":"rings","synopsis":"A night-shift nurse in a half-empty hospital starts receiving patients who were discharged years ago. A slow-burn horror that never leaves the building.","cast":["Meera Kulkarni","Arjun Rawat"],"director":"Nikhil Bansal","districts":["bhubaneswar","cuttack","bengaluru","patna"]},{"id":"salt-road","kind":"film","title":"The Salt Road","kicker":"English · Drama","langs":["English","Hindi"],"formats":["2D","IMAX"],"cert":"U/A","runtime":147,"score":8.8,"genres":["Drama","Adventure"],"palette":["#8fa4bd","#1b2532","#070a0e"],"motif":"lines","synopsis":"Two estranged brothers walk the old salt route from the Rann to the coast, carrying their father’s ledger and very little else.","cast":["Dev Anand Menon","Ira Sen"],"director":"Clara Mendes","districts":["bhubaneswar","bengaluru"]},{"id":"mo-sathi","kind":"film","title":"Mo Sathi","kicker":"Odia · Romance","langs":["Odia"],"formats":["2D"],"cert":"U","runtime":138,"score":8.2,"genres":["Romance","Comedy"],"palette":["#4fbf9a","#0b2a24","#050d0b"],"motif":"wave","synopsis":"A cycle-repair boy and a medical student keep missing each other by one bus. Four monsoons, one town, and a lot of borrowed umbrellas.","cast":["Sasmita Behera","Rohan Panda"],"director":"P. K. Sahoo","districts":["bhubaneswar","cuttack","rourkela"]},{"id":"chakravyuh","kind":"film","title":"Chakravyuh 2","kicker":"Hindi · Action","langs":["Hindi","Telugu"],"formats":["2D","IMAX"],"cert":"U/A","runtime":154,"score":7.9,"genres":["Action","Crime"],"palette":["#e05252","#3d0c0c","#0f0505"],"motif":"chevron","synopsis":"The accountant who burned a cartel from the inside is back on the same ledgers, this time with a district police unit that answers to nobody.","cast":["Vikram Sethi","Zoya Khan"],"director":"Rana Kapoor","districts":["bhubaneswar","cuttack","bengaluru","patna","rourkela"]},{"id":"paper-boats","kind":"film","title":"Paper Boats","kicker":"Odia · Indie","langs":["Odia","Bengali"],"formats":["2D"],"cert":"U/A","runtime":112,"score":8.6,"genres":["Drama","Indie"],"palette":["#f4c65a","#6b3d0b","#120b04"],"motif":"dots","synopsis":"A retired postmaster decides to deliver the one letter he never could. Shot in a single village over two monsoons with a cast of first-timers.","cast":["Gopal Mishra","Sunita Raut"],"director":"A. K. Jena","districts":["bhubaneswar","cuttack"]},{"id":"zero-gravity","kind":"film","title":"Zero Gravity","kicker":"English · Sci-fi","langs":["English","Hindi"],"formats":["2D","IMAX","4DX"],"cert":"U/A","runtime":136,"score":8.5,"genres":["Sci-fi","Thriller"],"palette":["#3f7bd6","#0d1c3a","#05080f"],"motif":"orbit","synopsis":"A maintenance crew on a decommissioned orbital hotel has ninety minutes to fall out of the sky in one piece.","cast":["Nadia Osei","Ben Halden"],"director":"Marcus Reid","districts":["bhubaneswar","bengaluru"]},{"id":"suna-bhandar","kind":"film","title":"Suna Bhandar","kicker":"Odia · Family","langs":["Odia"],"formats":["2D"],"cert":"U","runtime":141,"score":8,"genres":["Family","Comedy"],"palette":["#e26a8d","#3a0f24","#0f0509"],"motif":"grid","synopsis":"Three generations, one gold shop, and a wedding that nobody can afford. The family comedy that has been running in Cuttack for eleven weeks.","cast":["Bishnu Charan","Mamata Sahu"],"director":"R. C. Das","districts":["cuttack","rourkela","bhubaneswar"]}],"events":[{"id":"comedy-adda","kind":"event","type":"Comedy","title":"Comedy Adda — Open Mic","kicker":"Stand-up · 2 hrs","langs":["Odia","Hindi","English"],"formats":["Live"],"venueName":"Bakul Banquet, Saheed Nagar","area":"Saheed Nagar","price":249,"palette":["#f4c65a","#6b3d0b","#120b04"],"motif":"dots","age":"18+","synopsis":"Twelve comics, seven minutes each, one very patient host. The room where half of Odisha’s stand-up scene started.","districts":["bhubaneswar","cuttack"],"time":"20:00","dur":120,"cap":180},{"id":"bass-breeze","kind":"event","type":"Concert","title":"Bass & Breeze — Sunset Set","kicker":"Live music · 3 hrs","langs":["Instrumental"],"formats":["Live"],"venueName":"Chandrabhaga Amphitheatre","area":"Konark Road","price":899,"palette":["#3f7bd6","#0d1c3a","#05080f"],"motif":"wave","age":"16+","synopsis":"Four acts on the sand as the light goes: dub, disco, a Konark drum troupe, and a headline set you will hear about on Monday.","districts":["bhubaneswar"],"time":"17:30","dur":180,"cap":900},{"id":"odissi-night","kind":"event","type":"Dance","title":"Rangmanch: Odissi at Dusk","kicker":"Classical · 90 min","langs":["Odia"],"formats":["Live"],"venueName":"Rabindra Mandap","area":"Unit 4","price":349,"palette":["#e26a8d","#3a0f24","#0f0509"],"motif":"arc","age":"All ages","synopsis":"Six dancers, a live mardala ensemble, and the Mangalacharan performed the way it was taught in the gurukuls.","districts":["bhubaneswar","cuttack"],"time":"18:45","dur":90,"cap":420},{"id":"food-walk","kind":"event","type":"Food walk","title":"Old Cuttack Food Walk","kicker":"Guided walk · 2.5 hrs","langs":["Odia","Hindi"],"formats":["Outdoor"],"venueName":"Buxi Bazaar gate","area":"Buxi Bazaar","price":599,"palette":["#f2803c","#7a1f0a","#140806"],"motif":"lines","age":"All ages","synopsis":"Dahibara, chaat, thunka puri, and the story of the lanes that invented them. Nine stops, all food included.","districts":["cuttack"],"time":"17:00","dur":150,"cap":40},{"id":"pottery","kind":"event","type":"Workshop","title":"Wheel & Clay — Pottery Morning","kicker":"Workshop · 3 hrs","langs":["Odia","English"],"formats":["Hands-on"],"venueName":"Ekamra Haat crafts yard","area":"Ekamra Haat","price":1200,"palette":["#4fbf9a","#0b2a24","#050d0b"],"motif":"rings","age":"14+","synopsis":"Throw your own cup on a kick wheel with the potters of the Kumbhar Sahi guild. Clay, firing and chai included; pieces shipped in ten days.","districts":["bhubaneswar"],"time":"10:30","dur":180,"cap":24},{"id":"indie-night","kind":"event","type":"Concert","title":"Indie Night: Three Cities","kicker":"Live music · 4 hrs","langs":["Hindi","English","Kannada"],"formats":["Live"],"venueName":"Fandom, Indiranagar","area":"Indiranagar","price":1299,"palette":["#9a7bf0","#241a4a","#08060f"],"motif":"orbit","age":"18+","synopsis":"Three bands from three scenes share one stage: shoegaze from Guwahati, synth-pop from Kochi, and the loudest three-piece in Bengaluru.","districts":["bengaluru"],"time":"20:30","dur":240,"cap":600},{"id":"steel-comedy","kind":"event","type":"Comedy","title":"Steel City Comedy Night","kicker":"Stand-up · 2 hrs","langs":["Hindi","Odia"],"formats":["Live"],"venueName":"Civic Centre Hall","area":"Sector 5","price":199,"palette":["#8fa4bd","#1b2532","#070a0e"],"motif":"grid","age":"18+","synopsis":"The touring line-up that sells out every time it comes east. Four comics, one small hall, zero mercy.","districts":["rourkela"],"time":"19:30","dur":120,"cap":220}],"venues":[{"id":"chowk-cine-bbsr","districtId":"bhubaneswar","name":"Chowk Cineplex","area":"Patia","amenities":["Dolby Atmos","Recliners","Parking"],"screens":[{"id":"s1","name":"Screen 1","format":"2D","layout":"premium"},{"id":"s2","name":"Screen 2 · IMAX","format":"IMAX","layout":"grand"},{"id":"s3","name":"Screen 3","format":"2D","layout":"classic"}]},{"id":"ekamra-talkies","districtId":"bhubaneswar","name":"Ekamra Talkies","area":"Old Town","amenities":["Single screen","Heritage"],"screens":[{"id":"s1","name":"Main Hall","format":"2D","layout":"classic"}]},{"id":"silver-sands-bbsr","districtId":"bhubaneswar","name":"Silver Sands 4DX","area":"Chandrasekharpur","amenities":["4DX","Dolby Atmos","Food court"],"screens":[{"id":"s1","name":"4DX Hall","format":"4DX","layout":"premium"},{"id":"s2","name":"Screen 2","format":"2D","layout":"premium"}]},{"id":"millennium-ctc","districtId":"cuttack","name":"Millennium Cineplex","area":"College Square","amenities":["Dolby Atmos","Parking"],"screens":[{"id":"s1","name":"Screen 1","format":"2D","layout":"premium"},{"id":"s2","name":"Screen 2","format":"2D","layout":"classic"}]},{"id":"barabati-hall","districtId":"cuttack","name":"Barabati Talkies","area":"Barabati","amenities":["Single screen","Balcony"],"screens":[{"id":"s1","name":"Main Hall","format":"2D","layout":"classic"}]},{"id":"orion-blr","districtId":"bengaluru","name":"Orion Cineplex","area":"Indiranagar","amenities":["IMAX","Dolby Atmos","Valet"],"screens":[{"id":"s1","name":"IMAX","format":"IMAX","layout":"grand"},{"id":"s2","name":"Screen 2","format":"2D","layout":"premium"},{"id":"s3","name":"Screen 3","format":"4DX","layout":"premium"}]},{"id":"garuda-blr","districtId":"bengaluru","name":"Garuda Mall Cinemas","area":"Magrath Road","amenities":["Recliners","Food court"],"screens":[{"id":"s1","name":"Screen 1","format":"2D","layout":"premium"}]},{"id":"steel-city-rkl","districtId":"rourkela","name":"Steel City Cinema","area":"Sector 5","amenities":["Parking","Dolby"],"screens":[{"id":"s1","name":"Main Hall","format":"2D","layout":"classic"},{"id":"s2","name":"Screen 2","format":"2D","layout":"premium"}]},{"id":"bailey-pat","districtId":"patna","name":"Bailey Road Cineplex","area":"Bailey Road","amenities":["Dolby Atmos","Parking"],"screens":[{"id":"s1","name":"Screen 1","format":"2D","layout":"premium"},{"id":"s2","name":"Screen 2","format":"IMAX","layout":"grand"}]},{"id":"gandhi-maidan-pat","districtId":"patna","name":"Gandhi Maidan Talkies","area":"Gandhi Maidan","amenities":["Single screen"],"screens":[{"id":"s1","name":"Main Hall","format":"2D","layout":"classic"}]}]};

const PORT = process.env.PORT || 10000;
const DB_NAME = process.env.DB_NAME || 'chowk';
const DAYS = 6;
const TIMES = ['09:15', '12:30', '15:45', '19:00', '22:15'];
const LAYOUTS = {
  classic: { A: 14, B: 14, C: 16, D: 16, E: 18, F: 18, G: 18, H: 18, I: 20, J: 20 },
  premium: { A: 12, B: 14, C: 16, D: 16, E: 18, F: 18, G: 18, H: 20, I: 20, J: 20, K: 10, L: 10 },
  grand: { A: 16, B: 18, C: 20, D: 20, E: 22, F: 22, G: 22, H: 22, I: 24, J: 24, K: 12, L: 12 },
};
const CATS = { classic: { id: 'classic', name: 'Classic', price: 150 }, prime: { id: 'prime', name: 'Prime', price: 240 }, recliner: { id: 'recliner', name: 'Recliner', price: 420 } };
const ADMIN_USER = 'romit@chowk.app';
const ADMIN_SALT = 'kao51at0my';
const ADMIN_HASH = 'd7f61e449dcb86ce3be44d711ebda0e277980ea9f98d91d95574c4a639c04b3e';

let db, client;

/* ---------- helpers ---------- */
const sha256 = (s) => crypto.createHash('sha256').update(s).digest('hex');
const hash = (str) => { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
function rng(seed) { let a = seed >>> 0; return () => { a += 0x6d2b79f5; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const isoDate = (d) => { const x = new Date(d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
function dateList(n = DAYS, tzOffsetMinutes = 330) { const now = new Date(Date.now() + tzOffsetMinutes * 60000); const out = []; for (let i = 0; i < n; i++) { const d = new Date(now); d.setUTCDate(d.getUTCDate() + i); out.push(`${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`); } return out; }
const code = (len = 6) => { const abc = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; let out = ''; const b = crypto.randomBytes(len); for (let i = 0; i < len; i++) out += abc[b[i] % abc.length]; return out; };
const nowISO = () => new Date().toISOString();

function send(res, status, body) {
  const data = JSON.stringify(body);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
    'Cache-Control': 'no-store',
    'Content-Length': Buffer.byteLength(data),
  });
  res.end(data);
}
function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (c) => { raw += c; if (raw.length > 1e6) req.destroy(); });
    req.on('end', () => { try { resolve(raw ? JSON.parse(raw) : {}); } catch (e) { reject(new Error('Bad JSON body')); } });
    req.on('error', reject);
  });
}

/* ---------- seed ---------- */
async function seedIfEmpty() {
  const meta = await db.collection('meta').findOne({ _id: 'seed' });
  if (meta && meta.version === 2) return;
  await db.collection('districts').deleteMany({});
  await db.collection('films').deleteMany({});
  await db.collection('events').deleteMany({});
  await db.collection('venues').deleteMany({});
  await db.collection('shows').deleteMany({});
  await db.collection('districts').insertMany(SEED.districts.map((d) => ({ ...d, _id: d.id })));
  await db.collection('films').insertMany(SEED.films.map((f) => ({ ...f, _id: f.id })));
  await db.collection('events').insertMany(SEED.events.map((e) => ({ ...e, _id: e.id })));
  await db.collection('venues').insertMany(SEED.venues.map((v) => ({ ...v, _id: v.id })));
  await db.collection('meta').updateOne({ _id: 'seed' }, { $set: { version: 2, at: nowISO() } }, { upsert: true });
}

async function ensureShows() {
  // keep a rolling 6-day window of screenings for every venue screen x local film
  const dates = dateList(DAYS);
  const [films, venues, existing] = await Promise.all([
    db.collection('films').find({}).toArray(),
    db.collection('venues').find({}).toArray(),
    db.collection('shows').find({ date: { $gte: dates[0] } }).project({ _id: 1 }).toArray(),
  ]);
  const have = new Set(existing.map((s) => s._id));
  const docs = [];
  for (const venue of venues) {
    for (const screen of venue.screens || []) {
      const local = films.filter((f) => !f.districts || f.districts.includes(venue.districtId));
      for (const film of local) {
        if (screen.format !== '2D' && !(film.formats || ['2D']).includes(screen.format)) continue;
        const r = rng(hash(venue.id + screen.id + film.id));
        const count = 2 + Math.floor(r() * 3);
        const times = [...TIMES].sort(() => r() - 0.5).slice(0, count).sort();
        for (const date of dates) for (const time of times) {
          const id = `${film.id}__${venue.id}__${screen.id}__${date}__${time.replace(':', '')}`;
          if (have.has(id)) continue;
          docs.push({ _id: id, filmId: film.id, venueId: venue.id, screenId: screen.id, districtId: venue.districtId, date, time, format: screen.format });
        }
      }
    }
  }
  if (docs.length) await db.collection('shows').insertMany(docs, { ordered: false }).catch(() => {});
}

/* ---------- seats ---------- */
function rowsFor(venue, screenId) {
  const screen = (venue.screens || []).find((s) => s.id === screenId);
  const layout = LAYOUTS[(screen && screen.layout) || 'classic'] || LAYOUTS.classic;
  const rows = Object.entries(layout);
  return rows.map(([label, count], idx) => {
    const back = rows.length - idx;
    return { label, count, cat: back <= 2 ? 'recliner' : back <= 6 ? 'prime' : 'classic' };
  });
}
function baselineSold(showId, rows) {
  const sold = new Set(); const r = rng(hash(showId));
  for (const row of rows) { const fill = 0.1 + r() * 0.42; for (let n = 1; n <= row.count; n++) if (r() < fill) sold.add(row.label + n); }
  return sold;
}

/* ---------- app ---------- */
async function getState() {
  const [districts, films, events, venues, pricing] = await Promise.all([
    db.collection('districts').find({}).toArray(),
    db.collection('films').find({}).toArray(),
    db.collection('events').find({}).toArray(),
    db.collection('venues').find({}).toArray(),
    db.collection('meta').findOne({ _id: 'pricing' }),
  ]);
  const strip = (x) => { const { _id, ...rest } = x; return rest; };
  return { districts: districts.map(strip), films: films.map(strip), events: events.map(strip), venues: venues.map(strip), pricing: pricing ? pricing.cats : CATS };
}

async function bootstrap() {
  await ensureShows();
  const state = await getState();
  const shows = await db.collection('shows').find({ date: { $gte: dateList(1)[0] } }).toArray();
  return { ...state, shows: shows.map(({ _id, ...r }) => r) };
}

async function seatsFor(showId) {
  const show = await db.collection('shows').findOne({ _id: showId });
  if (!show) return null;
  const venue = await db.collection('venues').findOne({ _id: show.venueId });
  const rows = rowsFor(venue, show.screenId);
  const sold = baselineSold(showId, rows);
  const booked = await db.collection('bookings').find({ showId, status: 'confirmed' }).project({ seats: 1 }).toArray();
  booked.forEach((b) => b.seats.forEach((s) => sold.add(s)));
  return { show: (({ _id, ...r }) => r)(show), rows, taken: [...sold] };
}

async function createBooking(body) {
  const { showId, seats, phone, name, catId } = body;
  if (!showId || !Array.isArray(seats) || !seats.length) throw httpError(400, 'showId and seats are required');
  if (seats.length > 10) throw httpError(400, 'Up to 10 seats per booking');
  if (!/^\d{10}$/.test(String(phone || '').replace(/\D/g, ''))) throw httpError(400, 'A 10-digit mobile number is required');
  const seatInfo = await seatsFor(showId);
  if (!seatInfo) throw httpError(404, 'Show not found');
  const show = seatInfo.show;
  const pricing = (await db.collection('meta').findOne({ _id: 'pricing' })) || { cats: CATS };
  const cats = pricing.cats || CATS;
  const venue = await db.collection('venues').findOne({ _id: show.venueId });
  const screen = (venue.screens || []).find((s) => s.id === show.screenId);

  let perSeat;
  if (show.eventId) {
    const ev = await db.collection('events').findOne({ _id: show.eventId });
    perSeat = ev ? ev.price : 249;
  } else {
    const cat = cats[catId] ? catId : 'classic';
    perSeat = cats[cat].price;
  }

  const already = new Set(seatInfo.taken);
  const clash = seats.filter((s) => already.has(s));
  if (clash.length) throw httpError(409, `Just taken: ${clash.join(', ')}`);

  const id = 'CHW-' + code(6);
  const fees = seats.length * 15;
  const gst = Math.round(fees * 0.18);
  const quote = { subtotal: seats.length * perSeat, fees, gst, total: seats.length * perSeat + fees + gst };
  const doc = {
    _id: id, id, showId, seats: [...seats].sort(), phone: String(phone).replace(/\D/g, ''), name: name || '',
    perSeat, quote, status: 'confirmed', createdAt: nowISO(), payment: 'demo',
    kind: show.eventId ? 'event' : 'film', filmId: show.filmId || null, eventId: show.eventId || null,
    venueId: show.venueId, venueName: venue.name, screenName: screen ? screen.name : '',
    date: show.date, time: show.time, catId: show.eventId ? null : (catId || 'classic'),
  };
  try {
    await db.collection('bookings').insertOne(doc);
    await db.collection('seatlocks').insertMany(seats.map((s) => ({ showId, seat: s, bookingId: id })), { ordered: true });
  } catch (e) {
    await db.collection('bookings').deleteOne({ _id: id }).catch(() => {});
    if (e && e.code === 11000) throw httpError(409, 'One of those seats was just taken');
    throw e;
  }
  const { _id, ...out } = doc;
  return out;
}

function httpError(status, message) { const e = new Error(message); e.status = status; return e; }

async function requireAdmin(req) {
  const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!token) throw httpError(401, 'Sign in required');
  const session = await db.collection('sessions').findOne({ token });
  if (!session || new Date(session.expiresAt) < new Date()) throw httpError(401, 'Session expired');
  return session;
}

const ROUTES = [];
const route = (method, pattern, handler, admin) => ROUTES.push({ method, pattern, handler, admin });

route('GET', /^\/api\/health$/, async () => ({ ok: true, db: !!db, at: nowISO() }));
route('GET', /^\/api\/bootstrap$/, async () => bootstrap());
route('GET', /^\/api\/seats\/([^/]+)$/, async (m) => { const s = await seatsFor(decodeURIComponent(m[1])); if (!s) throw httpError(404, 'Show not found'); return s; });
route('GET', /^\/api\/bookings$/, async (m, req, url) => {
  const phone = (url.searchParams.get('phone') || '').replace(/\D/g, '');
  const id = (url.searchParams.get('id') || '').trim().toUpperCase();
  let q = {};
  if (id) q = { _id: id };
  else if (phone.length >= 6) q = { phone: { $regex: phone.slice(-10) + '$' } };
  else throw httpError(400, 'Pass ?phone= or ?id=');
  const list = await db.collection('bookings').find(q).sort({ createdAt: -1 }).limit(50).toArray();
  return { bookings: list.map(({ _id, ...r }) => r) };
});
route('POST', /^\/api\/bookings$/, async (m, req) => createBooking(await readBody(req)));
route('POST', /^\/api\/admin\/login$/, async (m, req) => {
  const { user, password } = await readBody(req);
  if (String(user || '').trim().toLowerCase() !== ADMIN_USER) throw httpError(401, 'Wrong email or password');
  if (sha256(ADMIN_SALT + ':' + String(password || '')) !== ADMIN_HASH) throw httpError(401, 'Wrong email or password');
  const token = crypto.randomBytes(24).toString('hex');
  const expiresAt = new Date(Date.now() + 12 * 3600 * 1000).toISOString();
  await db.collection('sessions').insertOne({ token, user: ADMIN_USER, createdAt: nowISO(), expiresAt });
  return { token, user: ADMIN_USER, expiresAt };
});
route('POST', /^\/api\/admin\/logout$/, async (m, req) => { const t = (req.headers.authorization || '').replace(/^Bearer\s+/i, ''); await db.collection('sessions').deleteOne({ token: t }); return { ok: true }; }, true);
route('GET', /^\/api\/admin\/overview$/, async () => {
  const [bookings, shows, films, events, venues] = await Promise.all([
    db.collection('bookings').find({ status: 'confirmed' }).toArray(),
    db.collection('shows').countDocuments({}),
    db.collection('films').countDocuments({}),
    db.collection('events').countDocuments({}),
    db.collection('venues').countDocuments({}),
  ]);
  return {
    stats: { bookings: bookings.length, seats: bookings.reduce((a, b) => a + b.seats.length, 0), gross: bookings.reduce((a, b) => a + (b.quote ? b.quote.total : 0), 0), shows, films, events, venues },
    recent: bookings.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1)).slice(0, 6).map(({ _id, ...r }) => r),
  };
}, true);
route('GET', /^\/api\/admin\/bookings$/, async () => {
  const list = await db.collection('bookings').find({}).sort({ createdAt: -1 }).limit(300).toArray();
  return { bookings: list.map(({ _id, ...r }) => r) };
}, true);
route('POST', /^\/api\/admin\/bookings\/([^/]+)\/cancel$/, async (m) => {
  const id = decodeURIComponent(m[1]);
  const r = await db.collection('bookings').updateOne({ _id: id }, { $set: { status: 'cancelled', cancelledAt: nowISO() } });
  if (!r.matchedCount) throw httpError(404, 'Booking not found');
  await db.collection('seatlocks').deleteMany({ bookingId: id });
  return { ok: true };
}, true);
route('POST', /^\/api\/admin\/films$/, async (m, req) => {
  const body = await readBody(req);
  if (!body.title) throw httpError(400, 'Title is required');
  const id = body.id || body.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const doc = { ...body, id, kind: 'film', palette: body.palette || ['#f4c65a', '#6b3d0b', '#120b04'], motif: body.motif || 'arc' };
  await db.collection('films').updateOne({ _id: id }, { $set: doc }, { upsert: true });
  return { film: doc };
}, true);
route('DELETE', /^\/api\/admin\/films\/([^/]+)$/, async (m) => { await db.collection('films').deleteOne({ _id: decodeURIComponent(m[1]) }); return { ok: true }; }, true);
route('POST', /^\/api\/admin\/events$/, async (m, req) => {
  const body = await readBody(req);
  if (!body.title) throw httpError(400, 'Title is required');
  const id = body.id || body.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const doc = { ...body, id, kind: 'event', palette: body.palette || ['#f4c65a', '#6b3d0b', '#120b04'], motif: body.motif || 'dots' };
  await db.collection('events').updateOne({ _id: id }, { $set: doc }, { upsert: true });
  return { event: doc };
}, true);
route('DELETE', /^\/api\/admin\/events\/([^/]+)$/, async (m) => { await db.collection('events').deleteOne({ _id: decodeURIComponent(m[1]) }); return { ok: true }; }, true);
route('POST', /^\/api\/admin\/venues$/, async (m, req) => {
  const body = await readBody(req);
  if (!body.name) throw httpError(400, 'Venue name is required');
  const id = body.id || body.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '-' + (body.districtId || '');
  const doc = { ...body, id };
  await db.collection('venues').updateOne({ _id: id }, { $set: doc }, { upsert: true });
  return { venue: doc };
}, true);
route('POST', /^\/api\/admin\/shows$/, async (m, req) => {
  const { filmId, venueId, screenId, date, time } = await readBody(req);
  const venue = await db.collection('venues').findOne({ _id: venueId });
  if (!venue) throw httpError(404, 'Venue not found');
  const id = `${filmId}__${venueId}__${screenId}__${date}__${String(time).replace(':', '')}`;
  const screen = (venue.screens || []).find((s) => s.id === screenId);
  await db.collection('shows').updateOne({ _id: id }, { $set: { id, filmId, venueId, screenId, districtId: venue.districtId, date, time, format: screen ? screen.format : '2D' } }, { upsert: true });
  return { ok: true, id };
}, true);
route('DELETE', /^\/api\/admin\/shows\/([^/]+)$/, async (m) => { await db.collection('shows').deleteOne({ _id: decodeURIComponent(m[1]) }); return { ok: true }; }, true);
route('POST', /^\/api\/admin\/pricing$/, async (m, req) => {
  const { cats } = await readBody(req);
  const merged = { ...CATS, ...(cats || {}) };
  await db.collection('meta').updateOne({ _id: 'pricing' }, { $set: { cats: merged } }, { upsert: true });
  return { cats: merged };
}, true);

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') return send(res, 204, {});
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  try {
    if (url.pathname === '/' || url.pathname === '') return send(res, 200, { name: 'Chowk API', ok: true, health: '/api/health' });
    for (const r of ROUTES) {
      if (r.method !== req.method) continue;
      const m = url.pathname.match(r.pattern);
      if (!m) continue;
      if (r.admin) await requireAdmin(req);
      const out = await r.handler(m, req, url);
      return send(res, 200, out);
    }
    send(res, 404, { error: 'Not found' });
  } catch (e) {
    send(res, e.status || 500, { error: e.message || 'Server error' });
  }
});

(async () => {
  client = new MongoClient(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 8000 });
  await client.connect();
  db = client.db(DB_NAME);
  await db.collection('bookings').createIndex({ phone: 1 });
  await db.collection('bookings').createIndex({ showId: 1 });
  await db.collection('seatlocks').createIndex({ showId: 1, seat: 1 }, { unique: true });
  await db.collection('sessions').createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
  await seedIfEmpty();
  await ensureShows();
  server.listen(PORT, () => console.log(`Chowk API on ${PORT}`));
})().catch((e) => { console.error('BOOT FAILED', e); process.exit(1); });
