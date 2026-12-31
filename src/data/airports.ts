export interface Airport {code: string; city: string; name: string; /** Other names people type. */ also: string}

/**
 * Airports in India with scheduled flights. Booking takes no passport, so there are none abroad.
 * The codes were checked against the public list of ourairports.com on 31 December 2026. Code | city | airport | other names
 */
const LIST = `
DEL|Delhi|Indira Gandhi International|New Delhi Gurgaon Noida
BOM|Mumbai|Chhatrapati Shivaji Maharaj International|Bombay
BLR|Bengaluru|Kempegowda International|Bangalore
HYD|Hyderabad|Rajiv Gandhi International|Secunderabad
MAA|Chennai|Chennai International|Madras
CCU|Kolkata|Netaji Subhas Chandra Bose International|Calcutta
AMD|Ahmedabad|Sardar Vallabhbhai Patel International|Gandhinagar
PNQ|Pune|Pune Airport|Poona
GOI|Goa|Dabolim|South Goa Panaji
GOX|Goa|Manohar International, Mopa|North Goa Panaji
COK|Kochi|Cochin International|Cochin Ernakulam
JAI|Jaipur|Jaipur International|
LKO|Lucknow|Chaudhary Charan Singh International|
GAU|Guwahati|Lokpriya Gopinath Bordoloi International|Gauhati
TRV|Thiruvananthapuram|Trivandrum International|Trivandrum
CCJ|Kozhikode|Calicut International|Calicut
CNN|Kannur|Kannur International|
CJB|Coimbatore|Coimbatore International|
IXM|Madurai|Madurai Airport|
TRZ|Tiruchirappalli|Tiruchirappalli International|Trichy
TCR|Thoothukudi|Tuticorin Airport|Tuticorin
SXV|Salem|Salem Airport|
PNY|Puducherry|Puducherry Airport|Pondicherry
VTZ|Visakhapatnam|Visakhapatnam Airport|Vizag
VGA|Vijayawada|Vijayawada Airport|Amaravati
TIR|Tirupati|Tirupati Airport|
RJA|Rajahmundry|Rajahmundry Airport|Rajamahendravaram
CDP|Kadapa|Kadapa Airport|Cuddapah
IXE|Mangaluru|Mangaluru International|Mangalore
HBX|Hubballi|Hubballi Airport|Hubli Dharwad
IXG|Belagavi|Belagavi Airport|Belgaum
MYQ|Mysuru|Mysuru Airport|Mysore
RQY|Shivamogga|Shivamogga Airport|Shimoga
IXX|Bidar|Bidar Airport|
BDQ|Vadodara|Vadodara Airport|Baroda
STV|Surat|Surat Airport|
HSR|Rajkot|Rajkot International, Hirasar|
BHU|Bhavnagar|Bhavnagar Airport|
JGA|Jamnagar|Jamnagar Airport|
BHJ|Bhuj|Bhuj Airport|Kutch
IXY|Kandla|Kandla Airport|Gandhidham
DIU|Diu|Diu Airport|
NAG|Nagpur|Dr. Babasaheb Ambedkar International|
ISK|Nashik|Nashik Airport|Nasik
SAG|Shirdi|Shirdi Airport|
KLH|Kolhapur|Kolhapur Airport|
IXU|Chhatrapati Sambhajinagar|Aurangabad Airport|Aurangabad
NDC|Nanded|Nanded Airport|
JLG|Jalgaon|Jalgaon Airport|
BHO|Bhopal|Raja Bhoj Airport|
IDR|Indore|Devi Ahilya Bai Holkar Airport|
JLR|Jabalpur|Jabalpur Airport|
GWL|Gwalior|Gwalior Airport|
HJR|Khajuraho|Khajuraho Airport|
RPR|Raipur|Swami Vivekananda Airport|
JGB|Jagdalpur|Jagdalpur Airport|Bastar
PAB|Bilaspur|Bilaspur Airport|
BBI|Bhubaneswar|Biju Patnaik International|Cuttack Puri
JRG|Jharsuguda|Jharsuguda Airport|Sambalpur
IXR|Ranchi|Birsa Munda Airport|
DGH|Deoghar|Deoghar Airport|
PAT|Patna|Jay Prakash Narayan Airport|
GAY|Gaya|Gaya Airport|Bodh Gaya
DBR|Darbhanga|Darbhanga Airport|
IXB|Siliguri|Bagdogra Airport|Bagdogra Darjeeling
RDP|Durgapur|Kazi Nazrul Islam Airport|Andal Asansol
IXA|Agartala|Maharaja Bir Bikram Airport|
IMF|Imphal|Imphal Airport|
DIB|Dibrugarh|Dibrugarh Airport|
JRH|Jorhat|Jorhat Airport|
IXS|Silchar|Silchar Airport|
TEZ|Tezpur|Tezpur Airport|
SHL|Shillong|Shillong Airport|
AJL|Aizawl|Lengpui Airport|
DMU|Dimapur|Dimapur Airport|Kohima
HGI|Itanagar|Donyi Polo Airport|
IXZ|Port Blair|Veer Savarkar International|Sri Vijaya Puram Andaman
AGX|Agatti|Agatti Airport|Lakshadweep
SXR|Srinagar|Srinagar Airport|Kashmir
IXJ|Jammu|Jammu Airport|
IXL|Leh|Kushok Bakula Rimpochee Airport|Ladakh
DED|Dehradun|Jolly Grant Airport|Rishikesh Haridwar
PGH|Pantnagar|Pantnagar Airport|Nainital
DHM|Dharamshala|Kangra Airport|Kangra
KUU|Kullu|Bhuntar Airport|Manali
IXC|Chandigarh|Chandigarh Airport|Mohali
ATQ|Amritsar|Sri Guru Ram Dass Jee International|
VNS|Varanasi|Lal Bahadur Shastri International|Banaras Kashi
GOP|Gorakhpur|Gorakhpur Airport|
IXD|Prayagraj|Prayagraj Airport|Allahabad
KNU|Kanpur|Kanpur Airport|
AGR|Agra|Agra Airport|
BEK|Bareilly|Bareilly Airport|
AYJ|Ayodhya|Maharishi Valmiki International|
JDH|Jodhpur|Jodhpur Airport|
UDR|Udaipur|Maharana Pratap Airport|
JSA|Jaisalmer|Jaisalmer Airport|
BKB|Bikaner|Bikaner Airport|
KQH|Ajmer|Kishangarh Airport|Kishangarh
NMI|Navi Mumbai|Navi Mumbai International|Bombay Panvel
DXN|Noida|Noida International, Jewar|Greater Noida Delhi
HDO|Ghaziabad|Hindon Airport|Hindon Delhi
AIP|Jalandhar|Adampur Airport|Adampur
HWR|Ludhiana|Halwara International|Halwara
IXP|Pathankot|Pathankot Airport|
HSS|Hisar|Maharaja Agrasen International|
MZS|Moradabad|Moradabad Airport|
VSV|Shravasti|Shravasti Airport|
GBI|Kalaburagi|Kalaburagi Airport|Gulbarga
KJB|Kurnool|Kurnool Airport|Orvakal
IXK|Keshod|Keshod Airport|Junagadh Gir
PBD|Porbandar|Porbandar Airport|
SDW|Sindhudurg|Sindhudurg Airport|Chipi Malvan
AVR|Amravati|Amravati Airport|
LTU|Latur|Latur Airport|
GDB|Gondia|Gondia Airport|
REW|Rewa|Rewa Airport|
AHA|Ambikapur|Maa Mahamaya Airport|
UKE|Bhawanipatna|Utkela Airport|Utkela
IXI|North Lakhimpur|Lilabari Airport|Lilabari`;
export const AIRPORTS: Airport[] = LIST.trim().split('\n').map(line => {
  const [code, city, name, also] = line.split('|');
  return {code, city, name, also};
});
export const airport = (code?: string): Airport | undefined => AIRPORTS.find(a => a.code === code);

/** The start of any word matches. A code or a city that starts with the text comes first. */
export const findAirports = (q: string): Airport[] => {
  const text = q.trim().toLowerCase();
  if (!text) {return AIRPORTS;}
  const starts = (s: string) => s.toLowerCase().startsWith(text);
  const inside = (s: string) => ` ${s}`.toLowerCase().includes(` ${text}`);
  const rank = (a: Airport) => (a.code.toLowerCase() === text ? 0 : starts(a.city) ? 1 : inside(a.also) ? 2 : starts(a.code) || inside(a.city) || inside(a.name) ? 3 : 4);
  return AIRPORTS.map(a => ({a, r: rank(a)})).filter(x => x.r < 4).sort((x, y) => x.r - y.r).map(x => x.a);
};
