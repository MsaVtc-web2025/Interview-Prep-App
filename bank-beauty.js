/* Beauty Therapist course - Muniseva Ashram Vocational Training Centre (MSA-VTC).
   Technical interview questions, from the PSSCIVE Class 11 "Beauty & Wellness -
   Beauty Therapist" book (the same book as the Chapter Quiz, chapters-beauty.js).
   must = mandatory client-safety points. Missing one triggers a warning and caps
   the score. The Hindi model answers avoid gendered first-person verbs
   ("करता/करती हूँ"), because the trade has both women and men. */
registerCourse({
  id: "beauty",
  name: "બ્યુટી થેરાપિસ્ટ",
  icon: "💅",
  tagline: "Skin Care, Manicure, Pedicure અને Waxing",
  mode: "technical",
  questions: [
{
  id: 1,
  cat: "સંક્રમણ નિયંત્રણ",
  q: "How do you sterilise and disinfect your tools and work area in a salon?",
  i18n: {
    gu: { q: "Salon માં તમે તમારા Tools અને Work Area ને કેવી રીતે Sterilise અને Disinfect કરો છો?" },
    hi: { q: "Salon में आप अपने Tools और Work Area को कैसे Sterilise और Disinfect करते हैं?",
          gu: "सबसे पहले हर Client से पहले और बाद में साबुन से हाथ धोने होते हैं। हर Client के बाद Tweezers, Scissors और Cuticle Pusher जैसे Metal Tools को साबुन-पानी से धोकर Autoclave में Sterilise किया जाता है, जो भाप से सारे कीटाणु मार देता है। जो Tools Autoclave में नहीं जा सकते, उन्हें 70% Alcohol जैसे Disinfectant Solution में डुबोकर रखा जाता है। Trolley, Couch और Work Surface को Disinfectant से पोंछा जाता है। हर Client के लिए नया Towel और नई Sheet इस्तेमाल होती है। Cotton, Spatula और Wax Strip जैसी Single Use चीज़ें तुरंत ढक्कन वाले Dustbin में डाली जाती हैं और दोबारा कभी इस्तेमाल नहीं होतीं।",
          tip: "«हाथ धोना» से शुरू कीजिए और Autoclave का नाम बोलिए। «Single Use चीज़ें दोबारा इस्तेमाल नहीं होतीं» जोड़ने से असली training दिखती है।" },
    en: { tip: "Start with hand washing and name the autoclave. Adding 'single-use items are never used again' shows real training." }
  },
  kw: [["autoclave", "uv", "steriliser", "sterilizer", "sterilise", "sterilize", "boil", "boiling"], ["disinfect", "disinfectant", "dettol", "spirit", "alcohol", "savlon", "chemical"], ["towel", "towels", "sheet", "linen", "fresh"], ["trolley", "couch", "chair", "surface", "table", "work area", "floor"], ["dustbin", "bin", "waste", "dispose", "disposable", "single use", "throw"]],
  must: [{ kw: ["hand wash", "handwash", "wash my hand", "wash hand", "washing hand", "hand hygiene", "sanitiser", "sanitizer", "hand rub", "soap"], gu: "હાથ ધોવા / હેન્ડ હાઇજીન" }],
  gu: "સૌથી પહેલાં દરેક Client પહેલાં અને પછી સાબુથી હાથ ધોઉં છું. દરેક Client પછી Tweezers, Scissors અને Cuticle Pusher જેવા Metal Tools સાબુ-પાણીથી ધોઈને Autoclave માં Sterilise કરું છું, જે વરાળથી બધા જંતુ મારી નાખે છે. જે Tools Autoclave માં ન જઈ શકે, તેને 70% Alcohol જેવા Disinfectant Solution માં ડુબાડી રાખું છું. Trolley, Couch અને Work Surface ને Disinfectant થી લૂછું છું. દરેક Client માટે નવો Towel અને નવી Sheet વાપરું છું. Cotton, Spatula અને Wax Strip જેવી Single Use વસ્તુઓ તરત ઢાંકણવાળા Dustbin માં નાખું છું; તે ક્યારેય બીજી વાર વપરાતી નથી.",
  en: "First I wash my hands with soap before and after every client. After each client I wash the metal tools like tweezers, scissors and cuticle pushers with soap and water, then I sterilise them in an autoclave, which kills all the germs with steam. Tools that cannot go in the autoclave I keep dipped in a disinfectant solution like seventy percent alcohol. I wipe the trolley, the couch and the work surface with a disinfectant. I use a fresh towel and a fresh sheet for every client. Single use items like cotton, spatulas and wax strips go straight into a covered dustbin, and they are never used again.",
  tip: "«હાથ ધોવા» થી શરૂ કરો અને Autoclave નું નામ બોલો. «Single Use વસ્તુઓ બીજી વાર વપરાતી નથી» ઉમેરવાથી ખરી તાલીમ દેખાય છે."
},
{
  id: 2,
  cat: "મૂળભૂત",
  q: "What are the main steps of a manicure?",
  i18n: {
    gu: { q: "Manicure ના મુખ્ય Steps કયા કયા છે?" },
    hi: { q: "Manicure के मुख्य Steps कौन कौन से हैं?",
          gu: "सबसे पहले Client के हाथ और Nails में कोई Cut, Infection या Fungus तो नहीं, यह देखना होता है। फिर Cotton और Polish Remover से पुरानी Nail Polish हटाई जाती है। उसके बाद Client की पसंद का Shape देते हुए Nails को एक ही दिशा में File किया जाता है। उँगलियों को गुनगुने साबुन वाले पानी में भिगोया जाता है, Cuticle Cream लगाकर Cuticle Pusher से Cuticles को धीरे से पीछे किया जाता है। हाथों पर Scrub और Cream से Massage होती है। आख़िर में Nail Plate को साफ़ करके चिकनाई हटाई जाती है और Base Coat, Nail Colour के दो Coat और Top Coat लगाए जाते हैं।",
          tip: "Steps सही क्रम में बोलिए। शुरुआत में «Cut या Infection देखना» बोलने से पता चलता है कि आप Client की Safety को पहले रखते हैं।" },
    en: { tip: "Say the steps in the right order. Starting with 'I check for cuts or infection' shows you put the client's safety first." }
  },
  kw: [["polish remover", "remover", "remove the old", "acetone", "old polish", "old nail polish"], ["file", "filing", "shape", "emery"], ["soak", "warm water", "soapy", "bowl", "finger bowl"], ["cuticle", "cuticle pusher", "cuticle cream", "push back"], ["base coat", "top coat", "nail colour", "nail color", "enamel", "massage"]],
  must: [{ kw: ["infection", "cut", "fungus", "fungal", "wound", "contra", "disease", "check the hand", "check the nail"], gu: "Cut, Infection કે Fungus તપાસવા" }],
  gu: "સૌથી પહેલાં Client ના હાથ અને Nails માં કોઈ Cut, Infection કે Fungus તો નથી ને, તે તપાસું છું. પછી Cotton અને Polish Remover થી જૂની Nail Polish કાઢું છું. તે પછી Client ને ગમે તે Shape આપીને Nails ને એક જ દિશામાં File કરું છું. આંગળીઓને હૂંફાળા સાબુવાળા પાણીમાં પલાળું છું, Cuticle Cream લગાવીને Cuticle Pusher થી Cuticles ને હળવેથી પાછળ ધકેલું છું. હાથ પર Scrub અને Cream થી Massage કરું છું. છેલ્લે Nail Plate સાફ કરીને ચીકાશ દૂર કરું છું અને Base Coat, Nail Colour ના બે Coat અને Top Coat લગાવું છું.",
  en: "First I check the client's hands and nails for any cut, infection or fungus. Then I remove the old nail polish with cotton and polish remover. After that I file the nails in one direction into the shape the client wants. I soak the fingers in warm soapy water, apply cuticle cream and gently push back the cuticles with a cuticle pusher. I scrub the hands and massage them with cream. Last, I wipe the nail plate clean so that there is no grease on it, and I apply a base coat, two coats of nail colour and a top coat.",
  tip: "Steps સાચા ક્રમમાં બોલો. શરૂઆતમાં «Cut કે Infection તપાસું છું» બોલવાથી દેખાય છે કે તમે Client ની Safety ને પહેલી રાખો છો."
},
{
  id: 3,
  cat: "ત્વચા સંભાળ",
  q: "What are the different skin types, and how do you find out a client's skin type?",
  i18n: {
    gu: { q: "Skin ના અલગ અલગ પ્રકાર કયા છે, અને Client નો Skin Type તમે કેવી રીતે જાણો છો?" },
    hi: { q: "Skin के अलग-अलग प्रकार कौन से हैं, और Client का Skin Type आप कैसे पहचानते हैं?",
          gu: "Skin के मुख्य रूप से पाँच प्रकार हैं: Normal, Dry, Oily, Combination और Sensitive। Skin Type जानने के लिए पहले चेहरा Cleanse करके थोड़ी देर रुकना होता है, फिर Magnifying Lamp के नीचे Skin को देखकर और छूकर जाँचा जाता है। Oily Skin चमकदार होती है, उस पर खुले Pores और Blackheads होते हैं। Dry Skin खिंची हुई लगती है, पपड़ी और बारीक रेखाएँ दिखती हैं। Combination Skin में T-Zone यानी माथा, नाक और ठुड्डी Oily होते हैं और गाल Normal या Dry। Sensitive Skin जल्दी लाल हो जाती है। Client से उसकी Skin और Allergy के बारे में भी पूछकर Skin Type के अनुसार Products चुने जाते हैं।",
          tip: "पाँचों Skin Type गिनाइए और हर एक की पहचान एक लाइन में बताइए। Magnifying Lamp का नाम लेने से अच्छा असर पड़ता है।" },
    en: { tip: "Name all five skin types and give one line on how to spot each. Mentioning the magnifying lamp makes a good impression." }
  },
  kw: [["normal", "five", "types"], ["dry", "flaky", "tight"], ["oily", "shiny", "pores", "blackhead", "blackheads"], ["combination", "t zone", "t-zone", "forehead"], ["sensitive", "redness", "magnifying", "lamp", "cleanse", "analysis"]],
  gu: "Skin ના મુખ્યત્વે પાંચ પ્રકાર છે: Normal, Dry, Oily, Combination અને Sensitive. Skin Type જાણવા માટે પહેલાં ચહેરો Cleanse કરીને થોડી વાર રાહ જોઉં છું, પછી Magnifying Lamp નીચે Skin ને જોઈને અને અડીને તપાસું છું. Oily Skin ચમકતી હોય છે, તેના પર ખુલ્લા Pores અને Blackheads હોય છે. Dry Skin ખેંચાયેલી લાગે છે, તેના પર પોપડી અને ઝીણી રેખાઓ દેખાય છે. Combination Skin માં T-Zone એટલે કપાળ, નાક અને હડપચી (Chin) Oily હોય છે અને ગાલ Normal કે Dry હોય છે. Sensitive Skin જલદી લાલ થઈ જાય છે. Client ને તેની Skin અને Allergy વિશે પણ પૂછું છું અને Skin Type પ્રમાણે Products પસંદ કરું છું.",
  en: "There are mainly five skin types: normal, dry, oily, combination and sensitive. To find the skin type I first cleanse the face and wait for some time, then I look at the skin under a magnifying lamp and touch it. Oily skin looks shiny, with open pores and blackheads. Dry skin feels tight and looks flaky, with fine lines. Combination skin is oily on the T zone, that is the forehead, nose and chin, and normal or dry on the cheeks. Sensitive skin turns red easily. I also ask the client about their skin and any allergy, and I choose the products to suit the skin type.",
  tip: "પાંચેય Skin Type ગણાવો અને દરેકની ઓળખ એક લીટીમાં કહો. Magnifying Lamp નું નામ લેવાથી સારી છાપ પડે છે."
},
{
  id: 4,
  cat: "સલામતી",
  q: "What is a patch test, and why must you do it before a bleach or a new product?",
  i18n: {
    gu: { q: "Patch Test એટલે શું, અને Bleach કે નવી Product પહેલાં તે શા માટે કરવો જ જોઈએ?" },
    hi: { q: "Patch Test क्या है, और Bleach या नए Product से पहले उसे क्यों करना ज़रूरी है?",
          gu: "Patch Test से पूरी Treatment से पहले पता चलता है कि Client की Skin पर Product का Reaction होता है या नहीं। Bleach के लिए एक चम्मच Bleach Cream में Ammonia के दो-तीन दाने मिलाकर कान के पीछे Skin के छोटे हिस्से पर लगाए जाते हैं और दस से पंद्रह मिनट रुककर Client से खुजली या जलन के बारे में पूछा जाता है। Waxing के लिए Skin Sensitivity Test Forearm पर चौबीस घंटे पहले किया जाता है। अगर लाली, खुजली, जलन या सूजन हो, तो उसे तुरंत हटाया जाता है और वह Service नहीं की जाती। कोई Reaction न हो तो Treatment की जा सकती है। Result Client Record Card पर लिखा जाता है।",
          tip: "«Reaction हो तो तुरंत हटाना और Service नहीं करनी» — यह बोलना ज़रूरी है। Bleach के लिए «कान के पीछे, 10-15 मिनट» बोलने से जवाब पक्का लगता है।" },
    en: { tip: "You must say that if there is a reaction you remove it at once and do not do the service. Saying 'behind the ear, ten to fifteen minutes' for bleach makes the answer sound sure." }
  },
  kw: [["allergy", "allergic", "reaction", "react", "sensitive", "sensitivity"], ["behind the ear", "forearm", "elbow", "small patch", "small area"], ["minutes", "ten", "fifteen", "10", "15", "24", "twenty four", "hours", "wait"], ["redness", "itching", "itch", "burning", "swelling", "rash", "pain"], ["record", "card", "write", "note"]],
  must: [{ kw: ["do not do", "don't do", "not do the", "not go ahead", "stop", "remove", "avoid", "cancel", "no service", "not use", "do not use", "not continue"], gu: "Reaction હોય તો Service ન કરવી" }],
  gu: "Patch Test થી પૂરી Treatment પહેલાં ખબર પડે છે કે Client ની Skin પર Product નું Reaction આવે છે કે નહીં. Bleach માટે એક ચમચી Bleach Cream માં Ammonia ના બે-ત્રણ દાણા મિક્સ કરીને કાનની પાછળ Skin ના નાના ભાગ પર લગાવું છું, દસથી પંદર મિનિટ રાહ જોઉં છું અને Client ને ખંજવાળ કે બળતરા વિશે પૂછું છું. Waxing માટે Skin Sensitivity Test Forearm પર ચોવીસ કલાક પહેલાં કરવામાં આવે છે. જો લાલાશ, ખંજવાળ, બળતરા કે સોજો આવે, તો તરત કાઢી નાખું છું અને તે Service કરવામાં આવતી નથી. કોઈ Reaction ન આવે તો Treatment કરી શકાય. Result Client Record Card પર લખું છું.",
  en: "A patch test checks whether the client's skin reacts to a product before the full treatment. For bleach, I mix a teaspoon of bleach cream with two or three grains of ammonia, apply it on a small patch of skin behind the ear and wait ten to fifteen minutes, asking the client about any itching or burning. For waxing, a skin sensitivity test is done on the forearm twenty four hours before. If there is redness, itching, burning or swelling, I remove it at once and do not do the service. If there is no reaction, the treatment can go ahead. I write the result on the client record card.",
  tip: "«Reaction હોય તો તરત કાઢી નાખવું અને Service ન કરવી» — આ બોલવું ફરજિયાત છે. Bleach માટે «કાનની પાછળ, 10-15 મિનિટ» બોલવાથી જવાબ પાકો લાગે છે."
},
{
  id: 5,
  cat: "વૅક્સિંગ અને થ્રેડિંગ",
  q: "Explain how you do waxing. In which direction do you apply the wax and pull the strip?",
  i18n: {
    gu: { q: "Waxing તમે કેવી રીતે કરો છો તે સમજાવો. Wax કઈ દિશામાં લગાવો છો અને Strip કઈ દિશામાં ખેંચો છો?" },
    hi: { q: "Waxing आप कैसे करते हैं, समझाइए। Wax किस दिशा में लगाते हैं और Strip किस दिशा में खींचते हैं?",
          gu: "पहले Skin पर कोई Cut, Rash या Varicose Veins तो नहीं, यह देखना होता है और Allergy के बारे में पूछा जाता है। जगह साफ़ करके उस पर Powder लगाया जाता है ताकि Wax बालों पर चिपके। Heater में Wax पिघलाकर उसका Temperature अपनी कलाई या Forearm पर जाँचना होता है, ताकि Client जले नहीं। Spatula से Wax की पतली परत बालों के उगने की दिशा में लगाई जाती है, उस पर Strip दबाई जाती है, Skin को कसकर पकड़कर Strip को बालों के उगने की उलटी दिशा में, Skin के पास से, तेज़ी से खींचा जाता है। आख़िर में बचा हुआ Wax Oil से हटाकर Soothing Lotion लगाया जाता है।",
          tip: "दिशा साफ़ बोलिए: Wax बालों के उगने की दिशा में, Strip उलटी दिशा में। «Wax का Temperature कलाई पर जाँचना» छूटा तो Safety का Point कट जाता है।" },
    en: { tip: "Say the direction clearly: wax with the hair growth, strip against it. Leave out 'test the wax on my wrist' and you lose the safety point." }
  },
  kw: [["powder", "talc", "clean", "cleanse"], ["spatula", "thin layer"], ["direction of hair growth", "hair growth", "same direction"], ["strip", "against", "opposite", "quickly"], ["lotion", "soothing", "aloe", "oil", "antiseptic"]],
  must: [{ kw: ["wrist", "forearm", "temperature", "test the wax", "check the wax", "not too hot"], gu: "Wax નું Temperature તપાસવું" }],
  gu: "પહેલાં Skin પર કોઈ Cut, Rash કે Varicose Veins તો નથી ને, તે તપાસું છું અને Allergy વિશે પૂછું છું. જગ્યા સાફ કરીને તેના પર Powder લગાવું છું, જેથી Wax વાળ પર ચોંટે. Heater માં Wax ઓગાળીને તેનું Temperature મારા કાંડા કે Forearm પર તપાસું છું, જેથી Client દાઝે નહીં. Spatula થી Wax નું પાતળું પડ વાળ ઊગવાની દિશામાં લગાવું છું, તેના પર Strip દબાવું છું, Skin ને કસીને પકડીને Strip ને વાળ ઊગવાની વિરુદ્ધ દિશામાં, Skin ની નજીકથી, ઝડપથી ખેંચું છું. છેલ્લે વધેલું Wax Oil થી કાઢીને Soothing Lotion લગાવું છું.",
  en: "First I check the skin for cuts, rashes or varicose veins and ask about allergies. I clean the area and dust it with powder so that the wax sticks to the hair. I melt the wax in the heater and test the temperature on my own wrist or forearm so that it does not burn the client. I apply a thin layer of wax with a spatula in the direction of hair growth, press the strip on it, hold the skin tight and pull the strip quickly against the direction of hair growth, close to the skin. At the end I remove any wax left with oil and apply a soothing lotion.",
  tip: "દિશા સ્પષ્ટ બોલો: Wax વાળ ઊગવાની દિશામાં, Strip વિરુદ્ધ દિશામાં. «Wax નું Temperature કાંડા પર તપાસવું» ચૂકી ગયા તો Safety નો Point કપાય છે."
},
{
  id: 6,
  cat: "વૅક્સિંગ અને થ્રેડિંગ",
  q: "How do you do eyebrow threading, and how do you choose the right eyebrow shape?",
  i18n: {
    gu: { q: "Eyebrow Threading તમે કેવી રીતે કરો છો, અને સાચો Eyebrow Shape કેવી રીતે પસંદ કરો છો?" },
    hi: { q: "Eyebrow Threading आप कैसे करते हैं, और सही Eyebrow Shape कैसे चुनते हैं?",
          gu: "पहले Client के बाल बाँधे जाते हैं और Eyebrows को हल्के Antiseptic से साफ़ करके सुखाया जाता है, फिर Brush से बालों को एक दिशा में किया जाता है। Client को Skin कसकर पकड़ने को कहा जाता है। मज़बूत, पतले Cotton Thread का Loop बनाकर उसे लगभग बारह बार Twist किया जाता है और Twist को Skin पर घुमाया जाता है, जिससे अनचाहे बाल जड़ से निकल जाते हैं। Shape चेहरे के अनुसार चुना जाता है: Round Face के लिए Arched Eyebrow, Long Face के लिए सीधी Flat Eyebrow, और Oval Face पर हर Shape अच्छा लगता है। आख़िर में Soothing Lotion या Astringent लगाया जाता है।",
          tip: "दो हिस्सों में जवाब दीजिए: Threading का तरीका और चेहरे के अनुसार Shape। कम से कम दो Face Shape के उदाहरण दीजिए।" },
    en: { tip: "Answer in two parts: the threading method, then the shape for the face. Give at least two face-shape examples." }
  },
  kw: [["thread", "cotton thread", "twist", "loop"], ["root", "unwanted hair", "pull out"], ["tight", "hold the skin", "stretch"], ["round face", "long face", "oval", "face shape", "arched", "arch"], ["antiseptic", "lotion", "aloe", "soothing", "astringent"]],
  gu: "પહેલાં Client ના વાળ બાંધું છું અને Eyebrows ને હળવા Antiseptic થી સાફ કરીને સૂકવું છું, પછી Brush થી વાળ એક દિશામાં કરું છું. Client ને Skin કસીને પકડવા કહું છું. મજબૂત, પાતળા Cotton Thread નો Loop બનાવીને તેને લગભગ બાર વાર Twist કરું છું અને Twist ને Skin પર ફેરવું છું, જેથી નકામા વાળ મૂળમાંથી નીકળી જાય. Shape ચહેરા પ્રમાણે પસંદ કરું છું: Round Face માટે Arched Eyebrow, Long Face માટે સીધી Flat Eyebrow, અને Oval Face પર દરેક Shape સારો લાગે છે. છેલ્લે Soothing Lotion કે Astringent લગાવું છું.",
  en: "First I tie back the client's hair, clean the eyebrows with a mild antiseptic and let them dry, then I brush the hairs in one direction. I ask the client to hold the skin tight. I make a loop of strong, thin cotton thread, twist it about twelve times and roll the twist along the skin, so that the unwanted hair comes out from the root. I choose the shape according to the face: an arched eyebrow for a round face, a flat straight eyebrow for a long face, and any shape suits an oval face. At the end I apply a soothing lotion or an astringent.",
  tip: "બે ભાગમાં જવાબ આપો: Threading ની રીત અને ચહેરા પ્રમાણે Shape. ઓછામાં ઓછા બે Face Shape ના ઉદાહરણ આપો."
},
{
  id: 7,
  cat: "ગ્રાહક સેવા",
  q: "A new client comes to the salon. How do you welcome them and prepare them for the service?",
  i18n: {
    gu: { q: "Salon માં નવા Client આવે છે. તમે તેમનું સ્વાગત કેવી રીતે કરશો અને Service માટે તૈયાર કેવી રીતે કરશો?" },
    hi: { q: "Salon में नया Client आता है। आप उनका स्वागत कैसे करेंगे और Service के लिए उन्हें कैसे तैयार करेंगे?",
          gu: "मुस्कुराकर Client का स्वागत किया जाता है, बैठने को कहा जाता है और नाम पूछा जाता है। फिर छोटा सा Consultation होता है: वे कौन सी Service चाहते हैं, यह पूछकर उनकी Skin, बाल या Nails देखे जाते हैं, और Allergy, Skin की तकलीफ़ या कोई दवा चल रही हो तो उसके बारे में पूछा जाता है। Client Record Card पर उनकी जानकारी और Treatment लिखा जाता है। शुरू करने से पहले Service, उसमें लगने वाला समय और Price समझाए जाते हैं। फिर उन्हें Chair या Couch पर आराम से बिठाकर कपड़ों को Gown या Towel से ढका जाता है और सारे Tools और Products Trolley पर तैयार रखे जाते हैं।",
          tip: "«Allergy पूछना» और «Record Card भरना» — ये दो बातें आपको आम helper से अलग दिखाती हैं।" },
    en: { tip: "Asking about allergies and filling in the record card are the two things that set you apart from an ordinary helper." }
  },
  kw: [["greet", "welcome", "smile", "namaste", "seat"], ["consultation", "ask", "what service", "need"], ["record card", "record", "card", "details"], ["price", "cost", "charge", "time", "explain"], ["gown", "towel", "cover", "comfortable", "couch", "trolley"]],
  must: [{ kw: ["allergy", "allergic", "reaction", "sensitiv"], gu: "એલર્જી પૂછવી / તપાસવી" }],
  gu: "હસીને Client નું સ્વાગત કરું છું, બેસવાનું કહું છું અને નામ પૂછું છું. પછી ટૂંકું Consultation કરું છું: તેમને કઈ Service જોઈએ છે તે પૂછીને તેમની Skin, વાળ કે Nails જોઉં છું, અને Allergy, Skin ની તકલીફ કે કોઈ દવા ચાલતી હોય તો તે વિશે પૂછું છું. Client Record Card પર તેમની વિગત અને Treatment લખું છું. શરૂ કરતાં પહેલાં Service, તેમાં લાગતો સમય અને Price સમજાવું છું. પછી તેમને Chair કે Couch પર આરામથી બેસાડીને કપડાં Gown કે Towel થી ઢાંકું છું અને બધાં Tools અને Products Trolley પર તૈયાર રાખું છું.",
  en: "I greet the client with a smile, offer them a seat and ask their name. Then I do a short consultation: I ask what service they want, look at their skin, hair or nails, and ask about any allergy, skin problem or medicine they are taking. I fill in the client record card with their details and the treatment. Before I start, I explain the service, the time it will take and the price. Then I make them comfortable on the chair or couch, cover their clothes with a gown or towel, and keep all my tools and products ready on the trolley.",
  tip: "«Allergy પૂછવી» અને «Record Card ભરવું» — આ બે વાત તમને સામાન્ય Helper થી અલગ બતાવે છે."
},
{
  id: 8,
  cat: "સલામતી",
  q: "When should you not do a facial or waxing for a client?",
  i18n: {
    gu: { q: "Client ને ક્યારે Facial કે Waxing ન કરવું જોઈએ?" },
    hi: { q: "Client को कब Facial या Waxing नहीं करना चाहिए?",
          gu: "इन्हें Contra-indications कहते हैं। अगर उस जगह पर Cut, खुला घाव, जलन या Skin Infection हो, ताज़ा Sunburn, Rash या सूजन हो, या Facial के लिए आँख में Infection हो, तो Service नहीं की जाती। Waxing में Varicose Veins, मस्से (Moles और Warts) और हाल ही में Bleach या Peel की गई Skin से बचा जाता है। Diabetic Client और गर्भवती महिलाओं के साथ ख़ास ध्यान रखकर पहले पूछा जाता है। शक हो तो Risk नहीं लिया जाता; Client को नम्रता से समझाकर Doctor को दिखाने की सलाह दी जाती है।",
          tip: "«Contra-indication» शब्द बोलिए। हर एक का उदाहरण देने की ज़रूरत नहीं, पर Cut, Infection और Varicose Veins ज़रूर बोलिए।" },
    en: { tip: "Use the word 'contra-indication'. You need not list every one, but do say cuts, infection and varicose veins." }
  },
  kw: [["contra", "contra-indication", "contraindication", "contra indication"], ["cut", "wound", "burn", "broken skin"], ["infection", "rash", "swelling", "sunburn", "eczema"], ["varicose", "mole", "wart", "bleach", "diabetic", "diabetes", "pregnant"], ["doctor", "politely", "refer", "risk"]],
  gu: "આને Contra-indications કહેવાય. જો તે જગ્યાએ Cut, ખુલ્લો ઘા, દાઝેલી Skin કે Skin Infection હોય, તાજો Sunburn, Rash કે સોજો હોય, અથવા Facial માટે આંખમાં Infection હોય, તો Service કરવામાં આવતી નથી. Waxing માં Varicose Veins, મસા (Moles અને Warts) અને હમણાં જ Bleach કે Peel કરેલી Skin ટાળું છું. Diabetic Client અને સગર્ભા બહેનો સાથે ખાસ ધ્યાન રાખીને પહેલાં પૂછું છું. શંકા હોય તો Risk લેવામાં આવતું નથી; Client ને નમ્રતાથી સમજાવીને Doctor ને બતાવવાની સલાહ આપું છું.",
  en: "These are called contra-indications. I do not do the service if the client has a cut, an open wound, a burn or a skin infection on the area, a fresh sunburn, a rash or swelling, or an eye infection in the case of a facial. For waxing I avoid varicose veins, moles and warts, and skin that was recently bleached or peeled. I am extra careful with diabetic clients and pregnant women and ask them first. If I am not sure, I do not take the risk; I explain politely to the client and suggest that they see a doctor.",
  tip: "«Contra-indication» શબ્દ બોલો. દરેકનું ઉદાહરણ આપવાની જરૂર નથી, પણ Cut, Infection અને Varicose Veins જરૂર બોલો."
},
{
  id: 9,
  cat: "પ્રાથમિક સારવાર",
  q: "During a bleach or a facial, the client's skin starts burning or turns red. What will you do?",
  i18n: {
    gu: { q: "Bleach કે Facial દરમિયાન Client ની Skin બળવા લાગે કે લાલ થઈ જાય તો તમે શું કરશો?" },
    hi: { q: "Bleach या Facial के दौरान Client की Skin जलने लगे या लाल हो जाए तो आप क्या करेंगे?",
          gu: "Service तुरंत रोककर Product को गीली Cotton और ठंडे पानी से Skin से तुरंत हटाया जाता है। शांत रहकर Client को भरोसा दिलाया जाता है। किताब के अनुसार लाल हुए हिस्से पर बर्फ़ के टुकड़े रखकर ठंडक दी जाती है और फिर Lacto Calamine Lotion लगाया जाता है। उस Skin पर कोई और Cream या Product नहीं लगाया जाता। Senior को तुरंत बताया जाता है, और Skin पर सूजन आए, लाली फैले या Client की तबीयत ठीक न लगे तो Doctor के पास ले जाया जाता है। क्या हुआ और कौन सा Product लगा था, यह Record Card पर लिखा जाता है, ताकि उस Client पर वह Product फिर कभी इस्तेमाल न हो।",
          tip: "सबसे पहले «Service रोकना और Product हटाना» बोलिए, फिर «Senior को बताना»। बर्फ़ और Lacto Calamine का नाम लेने से किताब की सही जानकारी दिखती है।" },
    en: { tip: "Say 'stop the service and remove the product' first, then 'inform my senior'. Naming ice cubes and Lacto Calamine shows you know the book's first aid." }
  },
  kw: [["remove", "wipe", "wash off", "rinse"], ["ice", "ice cube", "cool water", "cold water", "cool"], ["calm", "reassure", "comfort"], ["calamine", "lacto calamine", "soothing", "lotion"], ["record", "card", "write", "product"]],
  must: [
    { kw: ["stop", "stop the service", "pause", "discontinue"], gu: "Service તરત બંધ કરવી" },
    { kw: ["senior", "doctor", "inform", "manager", "supervisor"], gu: "તરત સિનિયર કે ડોક્ટરને જાણ કરવી" }
  ],
  gu: "Service તરત બંધ કરીને Product ને ભીની Cotton અને ઠંડા પાણીથી તરત Skin પરથી કાઢું છું. શાંત રહીને Client ને હિંમત આપું છું. પુસ્તક મુજબ લાલ થયેલા ભાગ પર બરફના ટુકડા મૂકીને ઠંડક આપું છું અને પછી Lacto Calamine Lotion લગાવું છું. તે Skin પર બીજી કોઈ Cream કે Product લગાવવામાં આવતી નથી. Senior ને તરત જાણ કરું છું, અને Skin પર સોજો આવે, લાલાશ ફેલાય કે Client ની તબિયત ઠીક ન લાગે તો Doctor પાસે લઈ જઈએ છીએ. શું થયું અને કઈ Product લાગી હતી, તે Record Card પર લખું છું, જેથી તે Client પર તે Product ફરી ક્યારેય ન વપરાય.",
  en: "I stop the service at once and remove the product from the skin immediately with wet cotton and cool water. I stay calm and reassure the client. As the book says, I place ice cubes over the red area to cool it and then apply Lacto Calamine lotion. I do not apply any other cream or product on that skin. I inform my senior immediately, and if the skin swells, the redness spreads or the client feels unwell, we take them to a doctor. I write on the record card what happened and which product was used, so that it is never used on that client again.",
  tip: "સૌથી પહેલાં «Service બંધ કરવી અને Product કાઢવી» બોલો, પછી «Senior ને જાણ કરવી». બરફ અને Lacto Calamine નું નામ લેવાથી પુસ્તકની સાચી જાણકારી દેખાય છે."
},
{
  id: 10,
  cat: "કામની રીત",
  q: "What personal hygiene and grooming should a beauty therapist keep?",
  i18n: {
    gu: { q: "Beauty Therapist એ કેવી Personal Hygiene અને Grooming રાખવી જોઈએ?" },
    hi: { q: "Beauty Therapist को कैसी Personal Hygiene और Grooming रखनी चाहिए?",
          gu: "Beauty Therapist Client के बहुत पास काम करता या करती है, इसलिए Personal Hygiene बहुत ज़रूरी है। रोज़ नहाना, Deodorant लगाना और साँस ताज़ा रखना ज़रूरी है। साफ़, प्रेस की हुई Uniform और आरामदायक Flat Shoes पहने जाते हैं। बाल साफ़-सुथरे बँधे या छोटे रखे जाते हैं। Nails छोटे और साफ़ हों, उखड़ी Polish न हो, और हर Client से पहले और बाद में हाथ धोए जाते हैं। गहने बहुत कम पहने जाते हैं ताकि Client को न लगें। काम से पहले तेज़ गंध वाला खाना नहीं खाया जाता, और Client के सामने Chewing Gum कभी नहीं चबाई जाती।",
          tip: "सिर से पैर तक क्रम में बोलिए: बाल, साँस, Uniform, Nails, Shoes। इससे जवाब पूरा और व्यवस्थित लगता है।" },
    en: { tip: "Go from head to toe: hair, breath, uniform, nails, shoes. It makes the answer complete and well organised." }
  },
  kw: [["bath", "bathe", "deodorant", "shower"], ["uniform", "ironed", "clean clothes", "apron"], ["hair", "tied", "neat"], ["nails", "short", "wash my hands", "hands"], ["jewellery", "jewelry", "breath", "shoes", "smell", "chewing gum"]],
  gu: "Beauty Therapist Client ની બહુ નજીક કામ કરે છે, એટલે Personal Hygiene બહુ જરૂરી છે. હું રોજ નાહું છું, Deodorant લગાવું છું અને શ્વાસ તાજો રાખું છું. સાફ, ઇસ્ત્રી કરેલો Uniform અને આરામદાયક Flat Shoes પહેરું છું. વાળ વ્યવસ્થિત બાંધેલા કે ટૂંકા રાખું છું. Nails ટૂંકા અને સાફ રાખું છું, ઉખડેલી Polish વગર, અને દરેક Client પહેલાં અને પછી હાથ ધોઉં છું. ઘરેણાં બહુ ઓછાં પહેરું છું, જેથી Client ને અડે નહીં. કામ પહેલાં તીખી ગંધવાળો ખોરાક ટાળું છું, અને Client સામે Chewing Gum ચાવવાનું હંમેશાં ટાળું છું.",
  en: "A beauty therapist works very close to the client, so personal hygiene is very important. I bathe every day, use a deodorant and keep my breath fresh. I wear a clean, ironed uniform and comfortable flat shoes. I keep my hair tied back neatly or short. I keep my nails short and clean, without chipped polish, and I wash my hands before and after every client. I wear very little jewellery so that it does not touch the client. I do not eat strong smelling food before work, and I never chew gum in front of a client.",
  tip: "માથાથી પગ સુધી ક્રમમાં બોલો: વાળ, શ્વાસ, Uniform, Nails, Shoes. તેનાથી જવાબ પૂરો અને વ્યવસ્થિત લાગે છે."
},
{
  id: 11,
  cat: "શિફ્ટ અને ટીમ",
  q: "Salons are busiest on weekends, at festivals and in the wedding season. Are you ready to work on those days?",
  i18n: {
    gu: { q: "Salon માં Weekend, તહેવાર અને લગ્નની સિઝનમાં સૌથી વધુ કામ હોય છે. શું તમે તે દિવસોમાં કામ કરવા તૈયાર છો?" },
    hi: { q: "Salon में Weekend, त्योहार और शादी के सीज़न में सबसे ज़्यादा काम होता है। क्या आप उन दिनों में काम करने के लिए तैयार हैं?",
          gu: "हाँ, मैं तैयार हूँ। मुझे पता है कि Salon में सबसे व्यस्त दिन Weekend, दिवाली और नवरात्रि जैसे त्योहार और शादी का सीज़न होते हैं, क्योंकि तभी Client फ़्री होते हैं और सबसे अच्छा दिखना चाहते हैं। उन दिनों समय पर पहुँचना, Team के साथ काम की योजना बनाना और Tools और Products पहले से तैयार रखना मेरी ज़िम्मेदारी है, ताकि किसी Client को इंतज़ार न करना पड़े। लंबे समय तक खड़े रहकर काम करना और भीड़ में भी नम्र रहना मेरे लिए मुश्किल नहीं है। बदले में Weekly Off हफ़्ते के किसी और दिन लेना Salon में आम बात है।",
          tip: "सीधे «हाँ» से शुरू कीजिए और बताइए कि आप जानते हैं कि ये दिन व्यस्त क्यों होते हैं। Weekday पर Off की बात शांति से रखिए, शर्त की तरह नहीं।" },
    en: { tip: "Start with a clear 'yes' and show that you know why those days are busy. Mention the weekday off calmly, not as a condition." }
  },
  kw: [["yes", "ready", "willing", "comfortable"], ["weekend", "festival", "diwali", "navratri", "wedding", "bridal"], ["team", "together", "colleague", "plan"], ["on time", "punctual", "advance", "in advance"], ["weekday", "weekly off", "week off", "off day"]],
  gu: "હા, હું તૈયાર છું. મને ખબર છે કે Salon માં સૌથી વ્યસ્ત દિવસો Weekend, દિવાળી અને નવરાત્રી જેવા તહેવાર અને લગ્નની સિઝન હોય છે, કારણ કે ત્યારે જ Client ફ્રી હોય છે અને સૌથી સારા દેખાવા માગે છે. એ દિવસોમાં સમયસર પહોંચું છું, Team સાથે કામનું આયોજન કરું છું અને Tools અને Products અગાઉથી તૈયાર રાખું છું, જેથી કોઈ Client ને રાહ ન જોવી પડે. લાંબો સમય ઊભા રહીને કામ કરવું અને ભીડમાં પણ નમ્ર રહેવું મારા માટે અઘરું નથી. બદલામાં Weekly Off અઠવાડિયાના કોઈ બીજા દિવસે લેવો Salon માં સામાન્ય વાત છે.",
  en: "Yes, I am ready. I understand that the busiest days in a salon are weekends, festivals like Diwali and Navratri, and the wedding season, because that is when clients are free and want to look their best. On those days I come on time, plan the work with my team and keep my tools and products ready in advance, so that no client has to wait. I can stand and work for long hours and stay polite even when it is crowded. In return, taking the weekly off on a weekday is normal in the salon trade.",
  tip: "સીધું «હા» થી શરૂ કરો અને બતાવો કે તમને ખબર છે કે આ દિવસો કેમ વ્યસ્ત હોય છે. Weekday પર Off ની વાત શાંતિથી કરો, શરત તરીકે નહીં."
}
]});
