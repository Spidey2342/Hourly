// Real photos for the sample group, served by Unsplash under its free licence: https://unsplash.com/license
// Each entry is [photo id, photographer]. Profiles are at unsplash.com/@<photographer>.
export const PHOTOS = {
  coffee: [["1637178036525-273a5a306f4d", "victorrutka"], ["1633515527809-58fa5b68bad6", "cerachiuu"], ["1684548856346-041e1a90d630", "shuvrosettledown"], ["1527044169434-217a1fb39848", "shootdelicious"], ["1631155989916-4aabcabcce8d", "hyang95"], ["1619028524591-67c73721d0c5", "jaygajjar"]],
  desk: [["1613734661939-9bd1f5f83644", "connorhome"], ["1652696290920-ee4c836c711e", "futc"], ["1736576660063-854d978613cd", "pparnxoxo"], ["1673431738089-c4fc9c2e96a7", "akshaypx"], ["1555960840-f536ae1e4e95", "_christianlambert"]],
  ramen: [["1734313276354-75c96b3c0c36", "haileytong"], ["1707528903668-bf2ce55b2e79", "innasafa"], ["1788620315351-9b2348538436", "zoshuacolah"], ["1769031240711-3b2c1231943a", "zoshuacolah"], ["1773817728515-612df7f78e1b", "ritsvall"], ["1780822734757-e45178b6b79c", "speeddragon35"], ["1786525746133-43d0a5288f6f", "syhussaini"]],
  shoes: [["1571913751682-6be088586251", "kishan__upadhyay"], ["1494134825241-9daf2b74efef", "sofiameli"], ["1512566793746-0f89bfe3cd06", "wasdrew"], ["1688548004498-d6f1b55c3b33", "lawlesscapture"], ["1722722954243-4f853400f920", "420aperture"]],
  road: [["1795353213186-f437dfe751c6", "arlindphotography"], ["1640660713374-7b2b04be61d5", "cais08"], ["1600112218627-1a108bf83e1a", "vanderspank"], ["1715798591466-aa549acf800f", "br00m"], ["1779737708701-ac0cafcef7a8", "chrisvomradio_jpeg"], ["1778506614676-93380808c28f", "greg_rosenke"]],
  night: [["1608690158878-1a96b29b455b", "msohebzaidi"], ["1606152536277-5aa1fd33e150", "borkography"], ["1642019341061-f81d61659c62", "9th_eye"], ["1616892931064-a9f3bf4627a5", "zerotake"], ["1705978590338-fbd6858b25c3", "icedcocoa"], ["1606152537426-33511d5b079d", "borkography"]],
  gig: [["1558342706-2140d4e3c357", "jrmswny"], ["1656283384093-1e227e621fad", "eldhosekuriyan"], ["1604364505966-e35d40abb1ae", "reganography"], ["1626439635784-ed6d0f6ea455", "teagan_emily"], ["1713592231622-34097be8e1e1", "iindahe"], ["1581968902132-d27ba6dd8b77", "crawnical"]],
  sheets: [["1529047033375-f402d3da24ca", "allexx54"], ["1536349788264-1b816db3cc13", "mrsbeccaschultz"], ["1712858260539-c5c91c1b4e7e", "jo_negatives"], ["1605134542908-581a01bc658d", "susan_wilkinson"]],
  bed: [["1630389715052-983a8e31faa6", "cloudett"], ["1671491276209-39a536e845a1", "shionadas"], ["1547211374-f44a1cfce7aa", "jontyson"]],
  plant: [["1609762751666-4ba213fb0b5f", "alpduran"], ["1657563495707-54532da2c206", "hansphoto"], ["1778764988229-8325d74dfbfe", "yanahd"], ["1772795831981-4b66d1a3063e", "lisoglazka"], ["1764072401157-17b5b4844d83", "donguyenkhanhs"]],
  pool: [["1777971023240-ddec7ac2ffa1", "chrisvomradio_jpeg"], ["1627910245176-a23ade388b53", "debidiem"], ["1560831641-63d991d97612", "emily_webster"], ["1790473860256-3c58d14f4e5d", "joeyzzz"]],
  city: [["1727224455278-e534aab5b882", "jclgraphics"], ["1600812897258-938b1bb288a8", "chrishenryphoto"], ["1772842853298-fcddfdfc73c1", "igormenezes"], ["1769321164143-2c3236c8fa6f", "dokae"], ["1780338692450-d9696f2bacf3", "senatsal"]],
  pet: [["1627157766791-4eeb96934b5d", "patrickslade"], ["1566765790386-c43812572bc2", "hendrikkilimann"], ["1630910627747-299d3bc50b4d", "heyphotoshoot"], ["1591606718891-f1d1f657a1c2", "edelputte"], ["1593194769136-ba3d22640f1c", "avdeeva_ms"], ["1611355753746-34bd555b0a14", "s_midili"]],
  snack: [["1767065603085-09c1ff775330", "diegoarenasderodrigo"], ["1767065604207-8876c6bfb5be", "diegoarenasderodrigo"], ["1767065603341-1c477b3e6625", "diegoarenasderodrigo"], ["1779832291336-bdd93c5d0bcd", "justalifein"], ["1767065604171-60c7bd2a1b32", "diegoarenasderodrigo"]],
  train: [["1667410933720-2cd357ab08ec", "d_tw"], ["1770919483472-5779b273fd75", "brett_jordan"], ["1793969291962-e365245d8709", "sandertraa"], ["1760969803243-a32d7768db17", "b2n1"], ["1786189830400-995dde4d4cfc", "attila_kocsner"]],
};

const SIZE = "w=600&h=800", BIG = "w=1080&h=1440";
export const photoUrl = (set, n) => `https://images.unsplash.com/photo-${PHOTOS[set][n % PHOTOS[set].length][0]}?${SIZE}&fit=crop&auto=format&q=70`;
export const large = (url) => url.replace(SIZE, BIG);

// The video draws to a canvas, so its photos have to be loaded first.
const cache = new Map();
export const cached = (url) => cache.get(url)?.img;
export const preload = (urls) => Promise.all([...new Set(urls)].map((url) => {
  if (!cache.has(url)) {
    const entry = { img: null };
    entry.wait = new Promise((done) => {
      const i = new Image();
      i.crossOrigin = "anonymous";
      i.onload = () => { entry.img = i; done(); };
      i.onerror = () => { cache.delete(url); done(); }; // offline: draw a plain tile and try again next time
      i.src = url;
    });
    cache.set(url, entry);
  }
  return cache.get(url).wait;
}));
