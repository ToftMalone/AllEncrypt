'use strict';
// Listes BIP39 (2048 mots chacune, licence MIT), sans accents pour rester faciles à retaper.
// Un mot tiré au hasard apporte 11 bits : cinq mots font 55 bits, avant même le coût d'Argon2id.
const MOTS = {
  fr: `
abaisser abandon abdiquer abeille abolir aborder aboutir aboyer abrasif abreuver abriter abroger abrupt
absence absolu absurde abusif abyssal academie acajou acarien accabler accepter acclamer accolade accroche
accuser acerbe achat acheter aciduler acier acompte acquerir acronyme acteur actif actuel adepte adequat
adhesif adjectif adjuger admettre admirer adopter adorer adoucir adresse adroit adulte adverbe aerer aeronef
affaire affecter affiche affreux affubler agacer agencer agile agiter agrafer agreable agrume aider aiguille
ailier aimable aisance ajouter ajuster alarmer alchimie alerte algebre algue aliener aliment alleger alliage
allouer allumer alourdir alpaga altesse alveole amateur ambigu ambre amenager amertume amidon amiral amorcer
amour amovible amphibie ampleur amusant analyse anaphore anarchie anatomie ancien aneantir angle angoisse
anguleux animal annexer annonce annuel anodin anomalie anonyme anormal antenne antidote anxieux apaiser
aperitif aplanir apologie appareil appeler apporter appuyer aquarium aqueduc arbitre arbuste ardeur ardoise
argent arlequin armature armement armoire armure arpenter arracher arriver arroser arsenic arteriel article
aspect asphalte aspirer assaut asservir assiette associer assurer asticot astre astuce atelier atome atrium
atroce attaque attentif attirer attraper aubaine auberge audace audible augurer aurore automne autruche avaler
avancer avarice avenir averse aveugle aviateur avide avion aviser avoine avouer avril axial axiome badge
bafouer bagage baguette baignade balancer balcon baleine balisage bambin bancaire bandage banlieue banniere
banquier barbier baril baron barque barrage bassin bastion bataille bateau batterie baudrier bavarder belette
belier belote benefice berceau berger berline bermuda besace besogne betail beurre biberon bicycle bidule
bijou bilan bilingue billard binaire biologie biopsie biotype biscuit bison bistouri bitume bizarre blafard
blague blanchir blessant blinder blond bloquer blouson bobard bobine boire boiser bolide bonbon bondir bonheur
bonifier bonus bordure borne botte boucle boueux bougie boulon bouquin bourse boussole boutique boxeur branche
brasier brave brebis breche breuvage bricoler brigade brillant brioche brique brochure broder bronzer brousse
broyeur brume brusque brutal bruyant buffle buisson bulletin bureau burin bustier butiner butoir buvable
buvette cabanon cabine cachette cadeau cadre cafeine caillou caisson calculer calepin calibre calmer calomnie
calvaire camarade camera camion campagne canal caneton canon cantine canular capable caporal caprice capsule
capter capuche carabine carbone caresser caribou carnage carotte carreau carton cascade casier casque cassure
causer caution cavalier caverne caviar cedille ceinture celeste cellule cendrier censurer central cercle
cerebral cerise cerner cerveau cesser chagrin chaise chaleur chambre chance chapitre charbon chasseur chaton
chausson chavirer chemise chenille chequier chercher cheval chien chiffre chignon chimere chiot chlorure
chocolat choisir chose chouette chrome chute cigare cigogne cimenter cinema cintrer circuler cirer cirque
citerne citoyen citron civil clairon clameur claquer classe clavier client cligner climat clivage cloche
clonage cloporte cobalt cobra cocasse cocotier coder codifier coffre cogner cohesion coiffer coincer colere
colibri colline colmater colonel combat comedie commande compact concert conduire confier congeler connoter
consonne contact convexe copain copie corail corbeau cordage corniche corpus correct cortege cosmique costume
coton coude coupure courage couteau couvrir coyote crabe crainte cravate crayon creature crediter cremeux
creuser crevette cribler crier cristal critere croire croquer crotale crucial cruel crypter cubique cueillir
cuillere cuisine cuivre culminer cultiver cumuler cupide curatif curseur cyanure cycle cylindre cynique
daigner damier danger danseur dauphin debattre debiter deborder debrider debutant decaler decembre dechirer
decider declarer decorer decrire decupler dedale deductif deesse defensif defiler defrayer degager degivrer
deglutir degrafer dejeuner delice deloger demander demeurer demolir denicher denouer dentelle denuder depart
depenser dephaser deplacer deposer deranger derober desastre descente desert designer desobeir dessiner
destrier detacher detester detourer detresse devancer devenir deviner devoir diable dialogue diamant dicter
differer digerer digital digne diluer dimanche diminuer dioxyde directif diriger discuter disposer dissiper
distance divertir diviser docile docteur dogme doigt domaine domicile dompter donateur donjon donner dopamine
dortoir dorure dosage doseur dossier dotation douanier double douceur douter doyen dragon draper dresser
dribbler droiture duperie duplexe durable durcir dynastie eblouir ecarter echarpe echelle eclairer eclipse
eclore ecluse ecole economie ecorce ecouter ecraser ecremer ecrivain ecrou ecume ecureuil edifier eduquer
effacer effectif effigie effort effrayer effusion egaliser egarer ejecter elaborer elargir electron elegant
elephant eleve eligible elitisme eloge elucider eluder emballer embellir embryon emeraude emission emmener
emotion emouvoir empereur employer emporter emprise emulsion encadrer enchere enclave encoche endiguer
endosser endroit enduire energie enfance enfermer enfouir engager engin englober enigme enjamber enjeu enlever
ennemi ennuyeux enrichir enrobage enseigne entasser entendre entier entourer entraver enumerer envahir
enviable envoyer enzyme eolien epaissir epargne epatant epaule epicerie epidemie epier epilogue epine episode
epitaphe epoque epreuve eprouver epuisant equerre equipe eriger erosion erreur eruption escalier espadon
espece espiegle espoir esprit esquiver essayer essence essieu essorer estime estomac estrade etagere etaler
etanche etatique eteindre etendoir eternel ethanol ethique ethnie etirer etoffer etoile etonnant etourdir
etrange etroit etude euphorie evaluer evasion eventail evidence eviter evolutif evoquer exact exagerer exaucer
exceller excitant exclusif excuse executer exemple exercer exhaler exhorter exigence exiler exister exotique
expedier explorer exposer exprimer exquis extensif extraire exulter fable fabuleux facette facile facture
faiblir falaise fameux famille farceur farfelu farine farouche fasciner fatal fatigue faucon fautif faveur
favori febrile feconder federer felin femme femur fendoir feodal fermer feroce ferveur festival feuille feutre
fevrier fiasco ficeler fictif fidele figure filature filetage filiere filleul filmer filou filtrer financer
finir fiole firme fissure fixer flairer flamme flasque flatteur fleau fleche fleur flexion flocon flore
fluctuer fluide fluvial folie fonderie fongible fontaine forcer forgeron formuler fortune fossile foudre
fougere fouiller foulure fourmi fragile fraise franchir frapper frayeur fregate freiner frelon fremir frenesie
frere friable friction frisson frivole froid fromage frontal frotter fruit fugitif fuite fureur furieux furtif
fusion futur gagner galaxie galerie gambader garantir gardien garnir garrigue gazelle gazon geant gelatine
gelule gendarme general genie genou gentil geologie geometre geranium germe gestuel geyser gibier gicler
girafe givre glace glaive glisser globe gloire glorieux golfeur gomme gonfler gorge gorille goudron gouffre
goulot goupille gourmand goutte graduel graffiti graine grand grappin gratuit gravir grenat griffure griller
grimper grogner gronder grotte groupe gruger grutier gruyere guepard guerrier guide guimauve guitare gustatif
gymnaste gyrostat habitude hachoir halte hameau hangar hanneton haricot harmonie harpon hasard helium hematome
herbe herisson hermine heron hesiter heureux hiberner hibou hilarant histoire hiver homard hommage homogene
honneur honorer honteux horde horizon horloge hormone horrible houleux housse hublot huileux humain humble
humide humour hurler hydromel hygiene hymne hypnose idylle ignorer iguane illicite illusion image imbiber
imiter immense immobile immuable impact imperial implorer imposer imprimer imputer incarner incendie incident
incliner incolore indexer indice inductif inedit ineptie inexact infini infliger informer infusion ingerer
inhaler inhiber injecter injure innocent inoculer inonder inscrire insecte insigne insolite inspirer instinct
insulter intact intense intime intrigue intuitif inutile invasion inventer inviter invoquer ironique irradier
irreel irriter isoler ivoire ivresse jaguar jaillir jambe janvier jardin jauger jaune javelot jetable jeton
jeudi jeunesse joindre joncher jongler joueur jouissif journal jovial joyau joyeux jubiler jugement junior
jupon juriste justice juteux juvenile kayak kimono kiosque label labial labourer lacerer lactose lagune laine
laisser laitier lambeau lamelle lampe lanceur langage lanterne lapin largeur larme laurier lavabo lavoir
lecture legal leger legume lessive lettre levier lexique lezard liasse liberer libre licence licorne liege
lievre ligature ligoter ligue limer limite limonade limpide lineaire lingot lionceau liquide lisiere lister
lithium litige littoral livreur logique lointain loisir lombric loterie louer lourd loutre louve loyal lubie
lucide lucratif lueur lugubre luisant lumiere lunaire lundi luron lutter luxueux machine magasin magenta
magique maigre maillon maintien mairie maison majorer malaxer malefice malheur malice mallette mammouth
mandater maniable manquant manteau manuel marathon marbre marchand mardi maritime marqueur marron marteler
mascotte massif materiel matiere matraque maudire maussade mauve maximal mechant meconnu medaille medecin
mediter meduse meilleur melange melodie membre memoire menacer mener menhir mensonge mentor mercredi merite
merle messager mesure metal meteore methode metier meuble miauler microbe miette mignon migrer milieu million
mimique mince mineral minimal minorer minute miracle miroiter missile mixte mobile moderne moelleux mondial
moniteur monnaie monotone monstre montagne monument moqueur morceau morsure mortier moteur motif mouche moufle
moulin mousson mouton mouvant multiple munition muraille murene murmure muscle museum musicien mutation muter
mutuel myriade myrtille mystere mythique nageur nappe narquois narrer natation nation nature naufrage nautique
navire nebuleux nectar nefaste negation negliger negocier neige nerveux nettoyer neurone neutron neveu niche
nickel nitrate niveau noble nocif nocturne noirceur noisette nomade nombreux nommer normatif notable notifier
notoire nourrir nouveau novateur novembre novice nuage nuancer nuire nuisible numero nuptial nuque nutritif
obeir objectif obliger obscur observer obstacle obtenir obturer occasion occuper ocean octobre octroyer
octupler oculaire odeur odorant offenser officier offrir ogive oiseau oisillon olfactif olivier ombrage
omettre onctueux onduler onereux onirique opale opaque operer opinion opportun opprimer opter optique orageux
orange orbite ordonner oreille organe orgueil orifice ornement orque ortie osciller osmose ossature otarie
ouragan ourson outil outrager ouvrage ovation oxyde oxygene ozone paisible palace palmares palourde palper
panache panda pangolin paniquer panneau panorama pantalon papaye papier papoter papyrus paradoxe parcelle
paresse parfumer parler parole parrain parsemer partager parure parvenir passion pasteque paternel patience
patron pavillon pavoiser payer paysage peigne peintre pelage pelican pelle pelouse peluche pendule penetrer
penible pensif penurie pepite peplum perdrix perforer periode permuter perplexe persil perte peser petale
petit petrir peuple pharaon phobie phoque photon phrase physique piano pictural piece pierre pieuvre pilote
pinceau pipette piquer pirogue piscine piston pivoter pixel pizza placard plafond plaisir planer plaque
plastron plateau pleurer plexus pliage plomb plonger pluie plumage pochette poesie poete pointe poirier
poisson poivre polaire policier pollen polygone pommade pompier ponctuel ponderer poney portique position
posseder posture potager poteau potion pouce poulain poumon pourpre poussin pouvoir prairie pratique precieux
predire prefixe prelude prenom presence pretexte prevoir primitif prince prison priver probleme proceder
prodige profond progres proie projeter prologue promener propre prospere proteger prouesse proverbe prudence
pruneau psychose public puceron puiser pulpe pulsar punaise punitif pupitre purifier puzzle pyramide quasar
querelle question quietude quitter quotient racine raconter radieux ragondin raideur raisin ralentir rallonge
ramasser rapide rasage ratisser ravager ravin rayonner reactif reagir realiser reanimer recevoir reciter
reclamer recolter recruter reculer recycler rediger redouter refaire reflexe reformer refrain refuge regalien
region reglage regulier reiterer rejeter rejouer relatif relever relief remarque remede remise remonter
remplir remuer renard renfort renifler renoncer rentrer renvoi replier reporter reprise reptile requin reserve
resineux resoudre respect rester resultat retablir retenir reticule retomber retracer reunion reussir revanche
revivre revolte revulsif richesse rideau rieur rigide rigoler rincer riposter risible risque rituel rival
riviere rocheux romance rompre ronce rondin roseau rosier rotatif rotor rotule rouge rouille rouleau routine
royaume ruban rubis ruche ruelle rugueux ruiner ruisseau ruser rustique rythme sabler saboter sabre sacoche
safari sagesse saisir salade salive salon saluer samedi sanction sanglier sarcasme sardine saturer saugrenu
saumon sauter sauvage savant savonner scalpel scandale scelerat scenario sceptre schema science scinder score
scrutin sculpter seance secable secher secouer secreter sedatif seduire seigneur sejour selectif semaine
sembler semence seminal senateur sensible sentence separer sequence serein sergent serieux serrure serum
service sesame sevir sevrage sextuple sideral siecle sieger siffler sigle signal silence silicium simple
sincere sinistre siphon sirop sismique situer skier social socle sodium soigneux soldat soleil solitude
soluble sombre sommeil somnoler sonde songeur sonnette sonore sorcier sortir sosie sottise soucieux soudure
souffle soulever soupape source soutirer souvenir spacieux spatial special sphere spiral stable station
sternum stimulus stipuler strict studieux stupeur styliste sublime substrat subtil subvenir succes sucre
suffixe suggerer suiveur sulfate superbe supplier surface suricate surmener surprise sursaut survie suspect
syllabe symbole symetrie synapse syntaxe systeme tabac tablier tactile tailler talent talisman talonner
tambour tamiser tangible tapis taquiner tarder tarif tartine tasse tatami tatouage taupe taureau taxer temoin
temporel tenaille tendre teneur tenir tension terminer terne terrible tetine texte theme theorie therapie
thorax tibia tiede timide tirelire tiroir tissu titane titre tituber toboggan tolerant tomate tonique tonneau
toponyme torche tordre tornade torpille torrent torse tortue totem toucher tournage tousser toxine traction
trafic tragique trahir train trancher travail trefle tremper tresor treuil triage tribunal tricoter trilogie
triomphe tripler triturer trivial trombone tronc tropical troupeau tuile tulipe tumulte tunnel turbine tuteur
tutoyer tuyau tympan typhon typique tyran ubuesque ultime ultrason unanime unifier union unique unitaire
univers uranium urbain urticant usage usine usuel usure utile utopie vacarme vaccin vagabond vague vaillant
vaincre vaisseau valable valise vallon valve vampire vanille vapeur varier vaseux vassal vaste vecteur vedette
vegetal vehicule veinard veloce vendredi venerer venger venimeux ventouse verdure verin vernir verrou verser
vertu veston veteran vetuste vexant vexer viaduc viande victoire vidange video vignette vigueur vilain village
vinaigre violon vipere virement virtuose virus visage viseur vision visqueux visuel vital vitesse viticole
vitrine vivace vivipare vocation voguer voile voisin voiture volaille volcan voltiger volume vorace vortex
voter vouloir voyage voyelle wagon xenon yacht zebre zenith zeste zoologie
`.trim().split(/\s+/),
  en: `
abandon ability able about above absent absorb abstract absurd abuse access accident account accuse achieve
acid acoustic acquire across act action actor actress actual adapt add addict address adjust admit adult
advance advice aerobic affair afford afraid again age agent agree ahead aim air airport aisle alarm album
alcohol alert alien all alley allow almost alone alpha already also alter always amateur amazing among amount
amused analyst anchor ancient anger angle angry animal ankle announce annual another answer antenna antique
anxiety any apart apology appear apple approve april arch arctic area arena argue arm armed armor army around
arrange arrest arrive arrow art artefact artist artwork ask aspect assault asset assist assume asthma athlete
atom attack attend attitude attract auction audit august aunt author auto autumn average avocado avoid awake
aware away awesome awful awkward axis baby bachelor bacon badge bag balance balcony ball bamboo banana banner
bar barely bargain barrel base basic basket battle beach bean beauty because become beef before begin behave
behind believe below belt bench benefit best betray better between beyond bicycle bid bike bind biology bird
birth bitter black blade blame blanket blast bleak bless blind blood blossom blouse blue blur blush board boat
body boil bomb bone bonus book boost border boring borrow boss bottom bounce box boy bracket brain brand brass
brave bread breeze brick bridge brief bright bring brisk broccoli broken bronze broom brother brown brush
bubble buddy budget buffalo build bulb bulk bullet bundle bunker burden burger burst bus business busy butter
buyer buzz cabbage cabin cable cactus cage cake call calm camera camp can canal cancel candy cannon canoe
canvas canyon capable capital captain car carbon card cargo carpet carry cart case cash casino castle casual
cat catalog catch category cattle caught cause caution cave ceiling celery cement census century cereal
certain chair chalk champion change chaos chapter charge chase chat cheap check cheese chef cherry chest
chicken chief child chimney choice choose chronic chuckle chunk churn cigar cinnamon circle citizen city civil
claim clap clarify claw clay clean clerk clever click client cliff climb clinic clip clock clog close cloth
cloud clown club clump cluster clutch coach coast coconut code coffee coil coin collect color column combine
come comfort comic common company concert conduct confirm congress connect consider control convince cook cool
copper copy coral core corn correct cost cotton couch country couple course cousin cover coyote crack cradle
craft cram crane crash crater crawl crazy cream credit creek crew cricket crime crisp critic crop cross crouch
crowd crucial cruel cruise crumble crunch crush cry crystal cube culture cup cupboard curious current curtain
curve cushion custom cute cycle dad damage damp dance danger daring dash daughter dawn day deal debate debris
decade december decide decline decorate decrease deer defense define defy degree delay deliver demand demise
denial dentist deny depart depend deposit depth deputy derive describe desert design desk despair destroy
detail detect develop device devote diagram dial diamond diary dice diesel diet differ digital dignity dilemma
dinner dinosaur direct dirt disagree discover disease dish dismiss disorder display distance divert divide
divorce dizzy doctor document dog doll dolphin domain donate donkey donor door dose double dove draft dragon
drama drastic draw dream dress drift drill drink drip drive drop drum dry duck dumb dune during dust dutch
duty dwarf dynamic eager eagle early earn earth easily east easy echo ecology economy edge edit educate effort
egg eight either elbow elder electric elegant element elephant elevator elite else embark embody embrace
emerge emotion employ empower empty enable enact end endless endorse enemy energy enforce engage engine
enhance enjoy enlist enough enrich enroll ensure enter entire entry envelope episode equal equip era erase
erode erosion error erupt escape essay essence estate eternal ethics evidence evil evoke evolve exact example
excess exchange excite exclude excuse execute exercise exhaust exhibit exile exist exit exotic expand expect
expire explain expose express extend extra eye eyebrow fabric face faculty fade faint faith fall false fame
family famous fan fancy fantasy farm fashion fat fatal father fatigue fault favorite feature february federal
fee feed feel female fence festival fetch fever few fiber fiction field figure file film filter final find
fine finger finish fire firm first fiscal fish fit fitness fix flag flame flash flat flavor flee flight flip
float flock floor flower fluid flush fly foam focus fog foil fold follow food foot force forest forget fork
fortune forum forward fossil foster found fox fragile frame frequent fresh friend fringe frog front frost
frown frozen fruit fuel fun funny furnace fury future gadget gain galaxy gallery game gap garage garbage
garden garlic garment gas gasp gate gather gauge gaze general genius genre gentle genuine gesture ghost giant
gift giggle ginger giraffe girl give glad glance glare glass glide glimpse globe gloom glory glove glow glue
goat goddess gold good goose gorilla gospel gossip govern gown grab grace grain grant grape grass gravity
great green grid grief grit grocery group grow grunt guard guess guide guilt guitar gun gym habit hair half
hammer hamster hand happy harbor hard harsh harvest hat have hawk hazard head health heart heavy hedgehog
height hello helmet help hen hero hidden high hill hint hip hire history hobby hockey hold hole holiday hollow
home honey hood hope horn horror horse hospital host hotel hour hover hub huge human humble humor hundred
hungry hunt hurdle hurry hurt husband hybrid ice icon idea identify idle ignore ill illegal illness image
imitate immense immune impact impose improve impulse inch include income increase index indicate indoor
industry infant inflict inform inhale inherit initial inject injury inmate inner innocent input inquiry insane
insect inside inspire install intact interest into invest invite involve iron island isolate issue item ivory
jacket jaguar jar jazz jealous jeans jelly jewel job join joke journey joy judge juice jump jungle junior junk
just kangaroo keen keep ketchup key kick kid kidney kind kingdom kiss kit kitchen kite kitten kiwi knee knife
knock know lab label labor ladder lady lake lamp language laptop large later latin laugh laundry lava law lawn
lawsuit layer lazy leader leaf learn leave lecture left leg legal legend leisure lemon lend length lens
leopard lesson letter level liar liberty library license life lift light like limb limit link lion liquid list
little live lizard load loan lobster local lock logic lonely long loop lottery loud lounge love loyal lucky
luggage lumber lunar lunch luxury lyrics machine mad magic magnet maid mail main major make mammal man manage
mandate mango mansion manual maple marble march margin marine market marriage mask mass master match material
math matrix matter maximum maze meadow mean measure meat mechanic medal media melody melt member memory
mention menu mercy merge merit merry mesh message metal method middle midnight milk million mimic mind minimum
minor minute miracle mirror misery miss mistake mix mixed mixture mobile model modify mom moment monitor
monkey monster month moon moral more morning mosquito mother motion motor mountain mouse move movie much
muffin mule multiply muscle museum mushroom music must mutual myself mystery myth naive name napkin narrow
nasty nation nature near neck need negative neglect neither nephew nerve nest net network neutral never news
next nice night noble noise nominee noodle normal north nose notable note nothing notice novel now nuclear
number nurse nut oak obey object oblige obscure observe obtain obvious occur ocean october odor off offer
office often oil okay old olive olympic omit once one onion online only open opera opinion oppose option
orange orbit orchard order ordinary organ orient original orphan ostrich other outdoor outer output outside
oval oven over own owner oxygen oyster ozone pact paddle page pair palace palm panda panel panic panther paper
parade parent park parrot party pass patch path patient patrol pattern pause pave payment peace peanut pear
peasant pelican pen penalty pencil people pepper perfect permit person pet phone photo phrase physical piano
picnic picture piece pig pigeon pill pilot pink pioneer pipe pistol pitch pizza place planet plastic plate
play please pledge pluck plug plunge poem poet point polar pole police pond pony pool popular portion position
possible post potato pottery poverty powder power practice praise predict prefer prepare present pretty
prevent price pride primary print priority prison private prize problem process produce profit program project
promote proof property prosper protect proud provide public pudding pull pulp pulse pumpkin punch pupil puppy
purchase purity purpose purse push put puzzle pyramid quality quantum quarter question quick quit quiz quote
rabbit raccoon race rack radar radio rail rain raise rally ramp ranch random range rapid rare rate rather
raven raw razor ready real reason rebel rebuild recall receive recipe record recycle reduce reflect reform
refuse region regret regular reject relax release relief rely remain remember remind remove render renew rent
reopen repair repeat replace report require rescue resemble resist resource response result retire retreat
return reunion reveal review reward rhythm rib ribbon rice rich ride ridge rifle right rigid ring riot ripple
risk ritual rival river road roast robot robust rocket romance roof rookie room rose rotate rough round route
royal rubber rude rug rule run runway rural sad saddle sadness safe sail salad salmon salon salt salute same
sample sand satisfy satoshi sauce sausage save say scale scan scare scatter scene scheme school science
scissors scorpion scout scrap screen script scrub sea search season seat second secret section security seed
seek segment select sell seminar senior sense sentence series service session settle setup seven shadow shaft
shallow share shed shell sheriff shield shift shine ship shiver shock shoe shoot shop short shoulder shove
shrimp shrug shuffle shy sibling sick side siege sight sign silent silk silly silver similar simple since sing
siren sister situate six size skate sketch ski skill skin skirt skull slab slam sleep slender slice slide
slight slim slogan slot slow slush small smart smile smoke smooth snack snake snap sniff snow soap soccer
social sock soda soft solar soldier solid solution solve someone song soon sorry sort soul sound soup source
south space spare spatial spawn speak special speed spell spend sphere spice spider spike spin spirit split
spoil sponsor spoon sport spot spray spread spring spy square squeeze squirrel stable stadium staff stage
stairs stamp stand start state stay steak steel stem step stereo stick still sting stock stomach stone stool
story stove strategy street strike strong struggle student stuff stumble style subject submit subway success
such sudden suffer sugar suggest suit summer sun sunny sunset super supply supreme sure surface surge surprise
surround survey suspect sustain swallow swamp swap swarm swear sweet swift swim swing switch sword symbol
symptom syrup system table tackle tag tail talent talk tank tape target task taste tattoo taxi teach team tell
ten tenant tennis tent term test text thank that theme then theory there they thing this thought three thrive
throw thumb thunder ticket tide tiger tilt timber time tiny tip tired tissue title toast tobacco today toddler
toe together toilet token tomato tomorrow tone tongue tonight tool tooth top topic topple torch tornado
tortoise toss total tourist toward tower town toy track trade traffic tragic train transfer trap trash travel
tray treat tree trend trial tribe trick trigger trim trip trophy trouble truck true truly trumpet trust truth
try tube tuition tumble tuna tunnel turkey turn turtle twelve twenty twice twin twist two type typical ugly
umbrella unable unaware uncle uncover under undo unfair unfold unhappy uniform unique unit universe unknown
unlock until unusual unveil update upgrade uphold upon upper upset urban urge usage use used useful useless
usual utility vacant vacuum vague valid valley valve van vanish vapor various vast vault vehicle velvet vendor
venture venue verb verify version very vessel veteran viable vibrant vicious victory video view village
vintage violin virtual virus visa visit visual vital vivid vocal voice void volcano volume vote voyage wage
wagon wait walk wall walnut want warfare warm warrior wash wasp waste water wave way wealth weapon wear weasel
weather web wedding weekend weird welcome west wet whale what wheat wheel when where whip whisper wide width
wife wild will win window wine wing wink winner winter wire wisdom wise wish witness wolf woman wonder wood
wool word work world worry worth wrap wreck wrestle wrist write wrong yard year yellow you young youth zebra
zero zone zoo
`.trim().split(/\s+/),
  it: `
abaco abbaglio abbinato abete abisso abolire abrasivo abrogato accadere accenno accusato acetone achille acido
acqua acre acrilico acrobata acuto adagio addebito addome adeguato aderire adipe adottare adulare affabile
affetto affisso affranto aforisma afoso africano agave agente agevole aggancio agire agitare agonismo agricolo
agrumeto aguzzo alabarda alato albatro alberato albo albume alce alcolico alettone alfa algebra aliante alibi
alimento allagato allegro allievo allodola allusivo almeno alogeno alpaca alpestre altalena alterno alticcio
altrove alunno alveolo alzare amalgama amanita amarena ambito ambrato ameba america ametista amico ammasso
ammenda ammirare ammonito amore ampio ampliare amuleto anacardo anagrafe analista anarchia anatra anca ancella
ancora andare andrea anello angelo angolare angusto anima annegare annidato anno annuncio anonimo anticipo
anzi apatico apertura apode apparire appetito appoggio approdo appunto aprile arabica arachide aragosta
araldica arancio aratura arazzo arbitro archivio ardito arenile argento argine arguto aria armonia arnese
arredato arringa arrosto arsenico arso artefice arzillo asciutto ascolto asepsi asettico asfalto asino asola
aspirato aspro assaggio asse assoluto assurdo asta astenuto astice astratto atavico ateismo atomico atono
attesa attivare attorno attrito attuale ausilio austria autista autonomo autunno avanzato avere avvenire
avviso avvolgere azione azoto azzimo azzurro babele baccano bacino baco badessa badilata bagnato baita balcone
baldo balena ballata balzano bambino bandire baraonda barbaro barca baritono barlume barocco basilico basso
batosta battuto baule bava bavosa becco beffa belgio belva benda benevole benigno benzina bere berlina beta
bibita bici bidone bifido biga bilancia bimbo binocolo biologo bipede bipolare birbante birra biscotto bisesto
bisnonno bisonte bisturi bizzarro blando blatta bollito bonifico bordo bosco botanico bottino bozzolo braccio
bradipo brama branca bravura bretella brevetto brezza briglia brillante brindare broccolo brodo bronzina
brullo bruno bubbone buca budino buffone buio bulbo buono burlone burrasca bussola busta cadetto caduco
calamaro calcolo calesse calibro calmo caloria cambusa camerata camicia cammino camola campale canapa candela
cane canino canotto cantina capace capello capitolo capogiro cappero capra capsula carapace carcassa cardo
carisma carovana carretto cartolina casaccio cascata caserma caso cassone castello casuale catasta catena
catrame cauto cavillo cedibile cedrata cefalo celebre cellulare cena cenone centesimo ceramica cercare certo
cerume cervello cesoia cespo ceto chela chiaro chicca chiedere chimera china chirurgo chitarra ciao ciclismo
cifrare cigno cilindro ciottolo circa cirrosi citrico cittadino ciuffo civetta civile classico clinica cloro
cocco codardo codice coerente cognome collare colmato colore colposo coltivato colza coma cometa commando
comodo computer comune conciso condurre conferma congelare coniuge connesso conoscere consumo continuo
convegno coperto copione coppia copricapo corazza cordata coricato cornice corolla corpo corredo corsia
cortese cosmico costante cottura covato cratere cravatta creato credere cremoso crescita creta criceto crinale
crisi critico croce cronaca crostata cruciale crusca cucire cuculo cugino cullato cupola curatore cursore
curvo cuscino custode dado daino dalmata damerino daniela dannoso danzare datato davanti davvero debutto
decennio deciso declino decollo decreto dedicato definito deforme degno delegare delfino delirio delta demenza
denotato dentro deposito derapata derivare deroga descritto deserto desiderio desumere detersivo devoto
diametro dicembre diedro difeso diffuso digerire digitale diluvio dinamico dinnanzi dipinto diploma dipolo
diradare dire dirotto dirupo disagio discreto disfare disgelo disposto distanza disumano dito divano divelto
dividere divorato doblone docente doganale dogma dolce domato domenica dominare dondolo dono dormire dote
dottore dovuto dozzina drago druido dubbio dubitare ducale duna duomo duplice duraturo ebano eccesso ecco
eclissi economia edera edicola edile editoria educare egemonia egli egoismo egregio elaborato elargire
elegante elencato eletto elevare elfico elica elmo elsa eluso emanato emblema emesso emiro emotivo emozione
empirico emulo endemico enduro energia enfasi enoteca entrare enzima epatite epilogo episodio epocale eppure
equatore erario erba erboso erede eremita erigere ermetico eroe erosivo errante esagono esame esanime esaudire
esca esempio esercito esibito esigente esistere esito esofago esortato esoso espanso espresso essenza esso
esteso estimare estonia estroso esultare etilico etnico etrusco etto euclideo europa evaso evidenza evitato
evoluto evviva fabbrica faccenda fachiro falco famiglia fanale fanfara fango fantasma fare farfalla farinoso
farmaco fascia fastoso fasullo faticare fato favoloso febbre fecola fede fegato felpa feltro femmina fendere
fenomeno fermento ferro fertile fessura festivo fetta feudo fiaba fiducia fifa figurato filo finanza finestra
finire fiore fiscale fisico fiume flacone flamenco flebo flemma florido fluente fluoro fobico focaccia focoso
foderato foglio folata folclore folgore fondente fonetico fonia fontana forbito forchetta foresta formica
fornaio foro fortezza forzare fosfato fosso fracasso frana frassino fratello freccetta frenata fresco frigo
frollino fronde frugale frutta fucilata fucsia fuggente fulmine fulvo fumante fumetto fumoso fune funzione
fuoco furbo furgone furore fuso futile gabbiano gaffe galateo gallina galoppo gambero gamma garanzia garbo
garofano garzone gasdotto gasolio gastrico gatto gaudio gazebo gazzella geco gelatina gelso gemello gemmato
gene genitore gennaio genotipo gergo ghepardo ghiaccio ghisa giallo gilda ginepro giocare gioiello giorno
giove girato girone gittata giudizio giurato giusto globulo glutine gnomo gobba golf gomito gommone gonfio
gonna governo gracile grado grafico grammo grande grattare gravoso grazia greca gregge grifone grigio grinza
grotta gruppo guadagno guaio guanto guardare gufo guidare ibernato icona identico idillio idolo idra idrico
idrogeno igiene ignaro ignorato ilare illeso illogico illudere imballo imbevuto imbocco imbuto immane immerso
immolato impacco impeto impiego importo impronta inalare inarcare inattivo incanto incendio inchino incisivo
incluso incontro incrocio incubo indagine india indole inedito infatti infilare inflitto ingaggio ingegno
inglese ingordo ingrosso innesco inodore inoltrare inondato insano insetto insieme insonnia insulina intasato
intero intonaco intuito inumidire invalido invece invito iperbole ipnotico ipotesi ippica iride irlanda
ironico irrigato irrorare isolato isotopo isterico istituto istrice italia iterare labbro labirinto lacca
lacerato lacrima lacuna laddove lago lampo lancetta lanterna lardoso larga laringe lastra latenza latino
lattuga lavagna lavoro legale leggero lembo lentezza lenza leone lepre lesivo lessato lesto letterale leva
levigato libero lido lievito lilla limatura limitare limpido lineare lingua liquido lira lirica lisca lite
litigio livrea locanda lode logica lombare londra longevo loquace lorenzo loto lotteria luce lucidato lumaca
luminoso lungo lupo luppolo lusinga lusso lutto macabro macchina macero macinato madama magico maglia magnete
magro maiolica malafede malgrado malinteso malsano malto malumore mana mancia mandorla mangiare manifesto
mannaro manovra mansarda mantide manubrio mappa maratona marcire maretta marmo marsupio maschera massaia
mastino materasso matricola mattone maturo mazurca meandro meccanico mecenate medesimo meditare mega melassa
melis melodia meninge meno mensola mercurio merenda merlo meschino mese messere mestolo metallo metodo mettere
miagolare mica micelio michele microbo midollo miele migliore milano milite mimosa minerale mini minore mirino
mirtillo miscela missiva misto misurare mitezza mitigare mitra mittente mnemonico modello modifica modulo
mogano mogio mole molosso monastero monco mondina monetario monile monotono monsone montato monviso mora
mordere morsicato mostro motivato motosega motto movenza movimento mozzo mucca mucosa muffa mughetto mugnaio
mulatto mulinello multiplo mummia munto muovere murale musa muscolo musica mutevole muto nababbo nafta
nanometro narciso narice narrato nascere nastrare naturale nautica naviglio nebulosa necrosi negativo negozio
nemmeno neofita neretto nervo nessuno nettuno neutrale neve nevrotico nicchia ninfa nitido nobile nocivo nodo
nome nomina nordico normale norvegese nostrano notare notizia notturno novella nucleo nulla numero nuovo
nutrire nuvola nuziale oasi obbedire obbligo obelisco oblio obolo obsoleto occasione occhio occidente
occorrere occultare ocra oculato odierno odorare offerta offrire offuscato oggetto oggi ognuno olandese
olfatto oliato oliva ologramma oltre omaggio ombelico ombra omega omissione ondoso onere onice onnivoro
onorevole onta operato opinione opposto oracolo orafo ordine orecchino orefice orfano organico origine
orizzonte orma ormeggio ornativo orologio orrendo orribile ortensia ortica orzata orzo osare oscurare osmosi
ospedale ospite ossa ossidare ostacolo oste otite otre ottagono ottimo ottobre ovale ovest ovino oviparo
ovocito ovunque ovviare ozio pacchetto pace pacifico padella padrone paese paga pagina palazzina palesare
pallido palo palude pandoro pannello paolo paonazzo paprica parabola parcella parere pargolo pari parlato
parola partire parvenza parziale passivo pasticca patacca patologia pattume pavone peccato pedalare pedonale
peggio peloso penare pendice penisola pennuto penombra pensare pentola pepe pepita perbene percorso perdonato
perforare pergamena periodo permesso perno perplesso persuaso pertugio pervaso pesatore pesista peso pestifero
petalo pettine petulante pezzo piacere pianta piattino piccino picozza piega pietra piffero pigiama pigolio
pigro pila pilifero pillola pilota pimpante pineta pinna pinolo pioggia piombo piramide piretico pirite
pirolisi pitone pizzico placebo planare plasma platano plenario pochezza poderoso podismo poesia poggiare
polenta poligono pollice polmonite polpetta polso poltrona polvere pomice pomodoro ponte popoloso porfido
poroso porpora porre portata posa positivo possesso postulato potassio potere pranzo prassi pratica precluso
predica prefisso pregiato prelievo premere prenotare preparato presenza pretesto prevalso prima principe
privato problema procura produrre profumo progetto prolunga promessa pronome proposta proroga proteso prova
prudente prugna prurito psiche pubblico pudica pugilato pugno pulce pulito pulsante puntare pupazzo pupilla
puro quadro qualcosa quasi querela quota raccolto raddoppio radicale radunato raffica ragazzo ragione ragno
ramarro ramingo ramo randagio rantolare rapato rapina rappreso rasatura raschiato rasente rassegna rastrello
rata ravveduto reale recepire recinto recluta recondito recupero reddito redimere regalato registro regola
regresso relazione remare remoto renna replica reprimere reputare resa residente responso restauro rete retina
retorica rettifica revocato riassunto ribadire ribelle ribrezzo ricarica ricco ricevere riciclato ricordo
ricreduto ridicolo ridurre rifasare riflesso riforma rifugio rigare rigettato righello rilassato rilevato
rimanere rimbalzo rimedio rimorchio rinascita rincaro rinforzo rinnovo rinomato rinsavito rintocco rinuncia
rinvenire riparato ripetuto ripieno riportare ripresa ripulire risata rischio riserva risibile riso rispetto
ristoro risultato risvolto ritardo ritegno ritmico ritrovo riunione riva riverso rivincita rivolto rizoma roba
robotico robusto roccia roco rodaggio rodere roditore rogito rollio romantico rompere ronzio rosolare rospo
rotante rotondo rotula rovescio rubizzo rubrica ruga rullino rumine rumoroso ruolo rupe russare rustico sabato
sabbiare sabotato sagoma salasso saldatura salgemma salivare salmone salone saltare saluto salvo sapere sapido
saporito saraceno sarcasmo sarto sassoso satellite satira satollo saturno savana savio saziato sbadiglio
sbalzo sbancato sbarra sbattere sbavare sbendare sbirciare sbloccato sbocciato sbrinare sbruffone sbuffare
scabroso scadenza scala scambiare scandalo scapola scarso scatenare scavato scelto scenico scettro scheda
schiena sciarpa scienza scindere scippo sciroppo scivolo sclerare scodella scolpito scomparto sconforto
scoprire scorta scossone scozzese scriba scrollare scrutinio scuderia scultore scuola scuro scusare sdebitare
sdoganare seccatura secondo sedano seggiola segnalato segregato seguito selciato selettivo sella selvaggio
semaforo sembrare seme seminato sempre senso sentire sepolto sequenza serata serbato sereno serio serpente
serraglio servire sestina setola settimana sfacelo sfaldare sfamato sfarzoso sfaticato sfera sfida sfilato
sfinge sfocato sfoderare sfogo sfoltire sforzato sfratto sfruttato sfuggito sfumare sfuso sgabello sgarbato
sgonfiare sgorbio sgrassato sguardo sibilo siccome sierra sigla signore silenzio sillaba simbolo simpatico
simulato sinfonia singolo sinistro sino sintesi sinusoide sipario sisma sistole situato slitta slogatura
sloveno smarrito smemorato smentito smeraldo smilzo smontare smottato smussato snellire snervato snodo
sobbalzo sobrio soccorso sociale sodale soffitto sogno soldato solenne solido sollazzo solo solubile solvente
somatico somma sonda sonetto sonnifero sopire soppeso sopra sorgere sorpasso sorriso sorso sorteggio sorvolato
sospiro sosta sottile spada spalla spargere spatola spavento spazzola specie spedire spegnere spelatura
speranza spessore spettrale spezzato spia spigoloso spillato spinoso spirale splendido sportivo sposo spranga
sprecare spronato spruzzo spuntino squillo sradicare srotolato stabile stacco staffa stagnare stampato stantio
starnuto stasera statuto stelo steppa sterzo stiletto stima stirpe stivale stizzoso stonato storico strappo
stregato stridulo strozzare strutto stuccare stufo stupendo subentro succoso sudore suggerito sugo sultano
suonare superbo supporto surgelato surrogato sussurro sutura svagare svedese sveglio svelare svenuto svezia
sviluppo svista svizzera svolta svuotare tabacco tabulato tacciare taciturno tale talismano tampone tannino
tara tardivo targato tariffa tarpare tartaruga tasto tattico taverna tavolata tazza teca tecnico telefono
temerario tempo temuto tendone tenero tensione tentacolo teorema terme terrazzo terzetto tesi tesserato
testato tetro tettoia tifare tigella timbro tinto tipico tipografo tiraggio tiro titanio titolo titubante
tizio tizzone toccare tollerare tolto tombola tomo tonfo tonsilla topazio topologia toppa torba tornare
torrone tortora toscano tossire tostatura totano trabocco trachea trafila tragedia tralcio tramonto transito
trapano trarre trasloco trattato trave treccia tremolio trespolo tributo tricheco trifoglio trillo trincea
trio tristezza triturato trivella tromba trono troppo trottola trovare truccato tubatura tuffato tulipano
tumulto tunisia turbare turchino tuta tutela ubicato uccello uccisore udire uditivo uffa ufficio uguale ulisse
ultimato umano umile umorismo uncinetto ungere ungherese unicorno unificato unisono unitario unte uovo upupa
uragano urgenza urlo usanza usato uscito usignolo usuraio utensile utilizzo utopia vacante vaccinato vagabondo
vagliato valanga valgo valico valletta valoroso valutare valvola vampata vangare vanitoso vano vantaggio
vanvera vapore varano varcato variante vasca vedetta vedova veduto vegetale veicolo velcro velina velluto
veloce venato vendemmia vento verace verbale vergogna verifica vero verruca verticale vescica vessillo vestale
veterano vetrina vetusto viandante vibrante vicenda vichingo vicinanza vidimare vigilia vigneto vigore vile
villano vimini vincitore viola vipera virgola virologo virulento viscoso visione vispo vissuto visura vita
vitello vittima vivanda vivido viziare voce voga volatile volere volpe voragine vulcano zampogna zanna zappato
zattera zavorra zefiro zelante zelo zenzero zerbino zibetto zinco zircone zitto zolla zotico zucchero zufolo
zulu zuppa
`.trim().split(/\s+/)
};
