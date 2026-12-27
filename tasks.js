import "./study-tracker.js";
import {
  addDoc,
  auth,
  collection,
  db,
  doc,
  getDoc,
  getDocs,
  onAuthStateChanged,
  query,
  serverTimestamp,
  setDoc,
  signOut,
  where,
} from "./firebase.js";
import { mathematicsQuestionBank } from "./mathematics-question-bank.js";
import { runTransaction } from "https://www.gstatic.com/firebasejs/12.0.0/firebase-firestore.js";

const physicsQuestions = [
  {
    prompt: "Two point charges exert a force F on each other at separation r. If both charges are doubled and the separation becomes 2r, what is the new force?",
    options: ["2F", "4F", "F", "F / 4"],
    answer: 2,
  },
  {
    prompt: "A point charge Q is at the centre of a spherical surface. What is the total electric flux through the sphere?",
    options: ["Q / (4πε₀)", "4πQ / ε₀", "Q / ε₀", "Zero"],
    answer: 2,
  },
  {
    prompt: "What is the magnitude of the force between charges 2 μC and 4 μC separated by 30 cm in vacuum?",
    options: ["0.08 N", "0.8 N", "8 N", "80 N"],
    answer: 1,
  },
  {
    prompt: "In which direction does the electric field point around an isolated positive point charge?",
    options: ["Radially inward", "Radially outward", "Along a circle around the charge", "There is no electric field"],
    answer: 1,
  },
  {
    prompt: "At the midpoint between equal and opposite charges, which way does the electric field point?",
    options: ["Toward the positive charge", "From the positive charge toward the negative charge", "Perpendicular to the line joining the charges", "The field is zero"],
    answer: 1,
  },
  {
    prompt: "What is the direction of an electric dipole moment?",
    options: ["From the negative charge to the positive charge", "From the positive charge to the negative charge", "Perpendicular to the dipole axis", "It has no direction"],
    answer: 0,
  },
  {
    prompt: "A dipole in a uniform electric field experiences maximum torque when the angle between its dipole moment and the field is:",
    options: ["0°", "45°", "90°", "180°"],
    answer: 2,
  },
  {
    prompt: "What is the torque on an electric dipole aligned parallel to a uniform electric field?",
    options: ["pE", "2pE", "Zero", "It cannot be determined"],
    answer: 2,
  },
  {
    prompt: "A flat area A is placed perpendicular to a uniform electric field of magnitude E. What is the electric flux through it?",
    options: ["EA", "E / A", "A / E", "Zero"],
    answer: 0,
  },
  {
    prompt: "Far from a short electric dipole, how does the magnitude of its axial electric field vary with distance r?",
    options: ["1 / r", "1 / r²", "1 / r³", "It is independent of r"],
    answer: 2,
  },
];

function createChemistryQuestionBank() {
  const topics = [
    {
      id: "solutions",
      questions: [
        ["A sample contains 0.20 mol solute in 500 mL of solution. What is its molarity?", ["0.10 M", "0.40 M", "2.5 M", "4.0 M"], 1],
        ["Which concentration unit is based on the mass of the solvent rather than the volume of the solution?", ["Mole fraction", "Molarity", "Molality", "Mass percent"], 2],
        ["An ideal mixture has xA = 0.30 and pure-component vapour pressure pA° = 120 kPa. Find pA.", ["36 kPa", "84 kPa", "120 kPa", "400 kPa"], 0],
        ["A liquid mixture has xA = 0.75, pA° = 40 kPa, and pB° = 80 kPa. Its total vapour pressure is:", ["40 kPa", "50 kPa", "60 kPa", "70 kPa"], 1],
        ["At constant temperature, a gas follows p = KHx. If its pressure becomes three times larger, its dissolved mole fraction becomes:", ["One-third as large", "Three times larger", "Unchanged", "Nine times larger"], 1],
        ["Unlike molecules attract one another less strongly than like molecules. The mixture is most likely to show:", ["Negative deviation from Raoult's law", "Positive deviation from Raoult's law", "No vapour pressure", "A fixed boiling point"], 1],
        ["A liquid mixture that boils above the ideal prediction because of stronger unlike-molecule attractions shows:", ["Positive deviation", "Negative deviation", "Zero deviation", "Henry's law behaviour"], 1],
        ["For an ideal solution, the enthalpy change on mixing is approximately:", ["Positive", "Negative", "Zero", "Equal to the enthalpy of vaporisation"], 2],
        ["At 300 K, a dilute solution has C = 0.10 mol L⁻¹. Using R = 0.082 L atm mol⁻¹ K⁻¹, estimate its osmotic pressure.", ["0.41 atm", "2.46 atm", "24.6 atm", "246 atm"], 1],
        ["A nonelectrolyte solution has Kf = 2.0 K kg mol⁻¹ and molality 0.50 mol kg⁻¹. The freezing-point depression is:", ["0.25 K", "1.0 K", "2.5 K", "4.0 K"], 1],
        ["Assuming complete dissociation, the van't Hoff factor for MgCl2 is:", ["1", "2", "3", "4"], 2],
        ["If each pair of solute particles forms one dimer, the ideal van't Hoff factor is:", ["0.5", "1", "2", "4"], 0],
        ["Two dilute solutions are isotonic at the same temperature when they have equal:", ["Mole fractions of solvent", "Osmotic pressures", "Masses of solute", "Boiling points"], 1],
        ["For a dilute solution containing a nonvolatile solute, relative lowering of solvent vapour pressure is proportional to the solute's:", ["Mole fraction", "Molarity squared", "Mass density", "Molecular volume"], 0],
        ["Osmotic-pressure measurements are especially useful for determining molar masses of:", ["Small volatile gases", "High-molar-mass polymers", "Insoluble metals", "Pure solvents"], 1],
      ],
    },
    {
      id: "electrochemistry",
      questions: [
        ["In an operating galvanic cell, electrons leave the:", ["Cathode", "Anode", "Salt bridge", "Electrolyte solution"], 1],
        ["The standard reduction potentials are E°(A²⁺/A) = +0.80 V and E°(B²⁺/B) = +0.34 V. For B|B²⁺||A²⁺|A, E°cell is:", ["−1.14 V", "−0.46 V", "+0.46 V", "+1.14 V"], 2],
        ["For a spontaneous electrochemical reaction under standard conditions, ΔG° is:", ["Negative", "Positive", "Always zero", "Equal to the activation energy"], 0],
        ["Which path carries electrons between the two electrodes of a galvanic cell?", ["The salt bridge", "The external wire", "The porous separator", "The electrolyte bulk"], 1],
        ["When a cell reaction quotient increases while temperature and composition remain otherwise comparable, the Nernst equation predicts that cell potential generally:", ["Increases", "Decreases", "Becomes infinite", "Cannot change"], 1],
        ["At chemical equilibrium for the cell reaction, the cell potential is:", ["Zero", "Equal to E°cell", "Always +1 V", "At its maximum"], 0],
        ["The main electrical role of a salt bridge is to:", ["Supply electrons to the cathode", "Maintain charge balance as ions move", "Increase the electrode surface area", "Stop the redox reaction"], 1],
        ["A conductor has resistance 25 Ω. Its conductance is:", ["0.04 S", "25 S", "625 S", "0.25 S"], 0],
        ["A solution has resistance 100 Ω in a cell with cell constant 0.50 cm⁻¹. Its conductivity is:", ["0.005 S cm⁻¹", "0.020 S cm⁻¹", "50 S cm⁻¹", "200 S cm⁻¹"], 0],
        ["Which is the SI unit of electrical conductivity?", ["S m⁻¹", "S m² mol⁻¹", "Ω m²", "mol S⁻¹"], 0],
        ["Molar conductivity is found by dividing conductivity by concentration expressed in:", ["mol m⁻³", "kg m⁻³", "mol kg⁻¹", "g L⁻¹"], 0],
        ["How much charge is required to oxidise 2 mol of electrons?", ["0.5 F", "1 F", "2 F", "4 F"], 2],
        ["During discharge of a lead-acid accumulator, the concentration of sulfuric acid:", ["Rises steadily", "Falls", "Remains exactly constant", "Becomes zero immediately"], 1],
        ["The overall product of the hydrogen-oxygen fuel-cell reaction is:", ["Water", "Methane", "Ammonia", "Carbon monoxide"], 0],
        ["In ordinary rusting, the iron surface region that releases electrons acts as the:", ["Cathode", "Anode", "Salt bridge", "Reference electrode"], 1],
      ],
    },
    {
      id: "chemical-kinetics",
      questions: [
        ["For the rate law rate = k[A][B]², the overall reaction order is:", ["1", "2", "3", "4"], 2],
        ["For rate = k[A], doubling [A] while holding other factors fixed makes the rate:", ["Half as large", "Twice as large", "Four times as large", "Unchanged"], 1],
        ["The units of a zero-order rate constant are:", ["s⁻¹", "L mol⁻¹ s⁻¹", "mol L⁻¹ s⁻¹", "L² mol⁻² s⁻¹"], 2],
        ["A first-order reaction has a half-life of 10 min. Its rate constant is approximately:", ["0.00693 min⁻¹", "0.0693 min⁻¹", "0.693 min⁻¹", "6.93 min⁻¹"], 1],
        ["For a first-order process, changing the starting concentration does not change its:", ["Half-life", "Rate constant at fixed temperature", "Reaction order", "All of these"], 3],
        ["Which graph is linear for a zero-order reaction?", ["ln[A] against time", "[A] against time", "1/[A] against time", "Rate against [A]²"], 1],
        ["For a first-order reaction, the slope of ln[A] versus time is:", ["+k", "−k", "1/k", "−1/k"], 1],
        ["A reactant concentration falls from 0.80 M to 0.50 M in 10 s. Its average disappearance rate is:", ["0.003 M s⁻¹", "0.030 M s⁻¹", "0.13 M s⁻¹", "3.0 M s⁻¹"], 1],
        ["A catalyst speeds a reaction primarily by providing a pathway with:", ["A lower activation barrier", "A larger equilibrium constant", "A more positive ΔG°", "A higher product energy"], 0],
        ["Raising temperature usually increases a reaction rate because a larger fraction of molecules:", ["Have energy at least equal to Ea", "Become catalysts", "Lose all kinetic energy", "Reach equilibrium instantly"], 0],
        ["Activation energy is commonly reported in:", ["mol kJ⁻¹", "kJ mol⁻¹", "K mol⁻¹", "s⁻¹"], 1],
        ["The molecularity assigned to a single elementary step must be:", ["A positive integer", "A negative integer", "A fraction", "The equilibrium constant"], 0],
        ["Hydrolysis carried out with water in large excess can often be treated kinetically as:", ["Pseudo-first-order", "Pseudo-zero-order in every reactant", "Second-order in water only", "Independent of concentration"], 0],
        ["After two half-lives of a first-order reaction, the fraction of reactant left is:", ["1/2", "1/3", "1/4", "1/8"], 2],
        ["The dimensions of a rate constant depend on the reaction's:", ["Temperature only", "Order", "Activation energy only", "Initial pressure only"], 1],
      ],
    },
    {
      id: "d-f-block",
      questions: [
        ["Which ground-state configuration is characteristic of a copper atom?", ["[Ar] 3d⁹ 4s²", "[Ar] 3d¹⁰ 4s¹", "[Ar] 3d⁸ 4s³", "[Ar] 3d¹⁰ 4s²"], 1],
        ["Which ion has no d electrons in its common ground-state configuration?", ["Sc³⁺", "Ti³⁺", "V²⁺", "Cr³⁺"], 0],
        ["Which ion has a completely filled 3d subshell?", ["Co²⁺", "Fe²⁺", "Zn²⁺", "Mn²⁺"], 2],
        ["A typical transition-metal ion is often coloured because it can undergo:", ["A d–d electronic transition", "Nuclear fission", "A change in proton number", "A transition between gas phases"], 0],
        ["The paramagnetism of many transition-metal ions is associated with:", ["Unpaired electrons", "Filled valence shells only", "Absence of a nucleus", "Paired electrons exclusively"], 0],
        ["Manganese can reach the +7 oxidation state in permanganate. This is possible mainly because:", ["Several valence electrons can participate in bonding", "It has no d electrons", "It is a noble gas", "Its nucleus loses protons"], 0],
        ["Variable oxidation states are common among transition elements because the energies of their outer ns and (n−1)d electrons are:", ["Very different", "Relatively close", "Always zero", "Identical to core electrons"], 1],
        ["Which ion is generally colourless because it has a d¹⁰ configuration?", ["Cu²⁺", "Ni²⁺", "Zn²⁺", "Ti³⁺"], 2],
        ["Across the lanthanoid series, atomic and ionic radii generally:", ["Increase sharply", "Decrease gradually", "Remain exactly fixed", "Alternate between zero and maximum"], 1],
        ["The gradual size decrease across the lanthanoids is chiefly linked to the weak shielding ability of:", ["1s electrons", "2p electrons", "4f electrons", "6p electrons"], 2],
        ["Which subshell is progressively occupied in the lanthanoid series?", ["3d", "4f", "5p", "6d"], 1],
        ["The most frequently observed oxidation state for lanthanoid ions is:", ["+1", "+2", "+3", "+5"], 2],
        ["Actinoids show a wider range of oxidation states than lanthanoids partly because their 5f electrons are:", ["More available for bonding", "Absent from every atom", "Always paired in a core shell", "More strongly shielded than 1s electrons"], 0],
        ["In acidic solution, permanganate ion is commonly reduced to:", ["MnO₄²⁻", "MnO₂", "Mn²⁺", "Mn metal"], 2],
        ["The near equality of zirconium and hafnium radii is an important consequence of:", ["Lanthanoid contraction", "The inert-pair effect", "Hydrogen bonding", "The isotope effect"], 0],
      ],
    },
    {
      id: "coordination-compounds",
      questions: [
        ["What is the oxidation state of cobalt in [Co(NH₃)₆]Cl₃?", ["0", "+1", "+2", "+3"], 3],
        ["Ethylenediamine (en) attaches to one metal centre through how many donor atoms?", ["One", "Two", "Three", "Four"], 1],
        ["Find the oxidation state of iron in [Fe(CN)₆]⁴⁻.", ["0", "+1", "+2", "+3"], 2],
        ["Which ligand is bidentate?", ["NH₃", "Cl⁻", "H₂O", "Ethylenediamine"], 3],
        ["The coordination number of nickel in [Ni(CO)₄] is:", ["2", "3", "4", "6"], 2],
        ["What is the accepted name of [Cu(NH₃)₄]SO₄?", ["Tetraamminecopper(I) sulfate", "Tetraamminecopper(II) sulfate", "Copper tetraamine sulfate", "Tetraamminecuprate(II) sulfide"], 1],
        ["The cis and trans forms of [Pt(NH₃)₂Cl₂] are examples of:", ["Linkage isomerism", "Geometrical isomerism", "Ionisation isomerism", "Coordination isomerism"], 1],
        ["How many facial/meridional geometrical arrangements are possible for an octahedral MA₃B₃ complex?", ["One", "Two", "Three", "Four"], 1],
        ["For octahedral Fe²⁺, which ligand below is most likely to produce a low-spin complex?", ["CN⁻", "F⁻", "Cl⁻", "H₂O"], 0],
        ["Tetrahedral complexes are usually high spin because their crystal-field splitting is:", ["Large compared with pairing energy in every case", "Small relative to typical pairing energy", "Always zero for d electrons", "Unaffected by ligand identity"], 1],
        ["Which geometry is favoured for [Ni(CN)₄]²⁻?", ["Tetrahedral", "Square planar", "Trigonal planar", "Linear"], 1],
        ["Chelating ligands often increase complex stability by forming:", ["One or more rings with the metal", "Only ionic crystals", "Free radicals in solution", "Metal hydrides"], 0],
        ["The nitrite ion can bind through nitrogen or oxygen. It is therefore:", ["Ambidentate", "Monodentate only", "Hexadentate", "A chelate ring"], 0],
        ["How many chloride counter-ions are outside the coordination sphere in [Co(NH₃)₅Cl]Cl₂?", ["0", "1", "2", "3"], 2],
        ["Two complexes with the same formula but different donor atoms attached to the metal exhibit:", ["Linkage isomerism", "Optical activity only", "Hydrate isomerism", "No isomerism"], 0],
      ],
    },
    {
      id: "haloalkanes-arenes",
      questions: [
        ["In an alkyl halide, the carbon bonded to halogen is usually:", ["Electron-rich and nucleophilic", "Partially positive and susceptible to nucleophilic attack", "A free radical", "Negatively charged in every solvent"], 1],
        ["Which substrate generally reacts fastest by an SN2 pathway, all else being comparable?", ["Methyl bromide", "tert-Butyl bromide", "2-Bromopropane", "2-Bromo-2-methylbutane"], 0],
        ["For a simple SN1 substitution, the rate-determining step involves:", ["Two reactants colliding together", "Ionisation of the substrate", "Formation of a double bond", "A radical chain"], 1],
        ["A benzylic carbocation is relatively stabilised by:", ["Resonance with the aromatic ring", "A strong inductive withdrawal from the ring", "Loss of its carbon atom", "Hydrogen bonding to the solvent only"], 0],
        ["Chlorobenzene is less reactive than chloroethane toward nucleophilic substitution partly because the aryl C–Cl bond:", ["Has partial double-bond character", "Is a pure ionic bond", "Is attached to an sp³ carbon", "Breaks spontaneously in water"], 0],
        ["Coupling two alkyl halide molecules with sodium in dry ether is known as the:", ["Wurtz reaction", "Sandmeyer reaction", "Kolbe reaction", "Reimer–Tiemann reaction"], 0],
        ["Treating an alkyl chloride with sodium iodide in acetone is a common example of:", ["Finkelstein halogen exchange", "Friedel–Crafts alkylation", "Aldol condensation", "Diazotisation"], 0],
        ["A Grignard reagent RMgX must be protected from water because water converts it mainly to:", ["RH", "RCOOH", "RCHO", "RNH₂"], 0],
        ["Nitration of chlorobenzene is commonly carried out with:", ["Dilute NaOH only", "Concentrated HNO₃ and H₂SO₄", "H₂/Ni", "CH₃MgBr"], 1],
        ["Although chlorine deactivates a benzene ring, it directs incoming electrophiles mainly to the:", ["Meta positions", "Ortho and para positions", "Ipso position only", "Side chain exclusively"], 1],
        ["Which solvent type commonly favours SN2 reactions by leaving anions relatively reactive?", ["Polar aprotic", "Strongly acidic protic", "Nonpolar gas", "Liquid metal"], 0],
        ["A tertiary alkyl halide in a polar protic solvent is especially suited to which pathway?", ["SN1", "SN2", "Only radical substitution", "No reaction under any condition"], 0],
        ["The carbon bearing halogen in an aryl halide is typically:", ["sp³ hybridised", "sp² hybridised", "sp hybridised", "Unhybridised"], 1],
        ["Heating bromoethane with aqueous KOH favours formation of:", ["Ethanol", "Ethene", "Ethane", "Ethanal"], 0],
        ["Heating a haloalkane with alcoholic KOH commonly favours:", ["Nucleophilic substitution to an alcohol", "Elimination to an alkene", "Oxidation to a carboxylic acid", "Reduction to an alkane"], 1],
      ],
    },
    {
      id: "alcohols-phenols-ethers",
      questions: [
        ["Phenol is more acidic than ethanol mainly because its conjugate base is:", ["Stabilised by resonance", "Destabilised by aromaticity", "A neutral radical", "Unable to delocalise charge"], 0],
        ["When an alcohol reacts with sodium metal, the gaseous product is:", ["Oxygen", "Hydrogen", "Carbon dioxide", "Methane"], 1],
        ["A mild oxidant such as PCC converts a primary alcohol most directly to an:", ["Aldehyde", "Ketone", "Ether", "Alkane"], 0],
        ["Oxidation of a secondary alcohol commonly gives a:", ["Ketone", "Carboxylate salt", "Primary amine", "Haloalkane"], 0],
        ["Passing ethanol vapour over heated alumina at high temperature chiefly produces:", ["Ethene", "Ethanoic acid", "Ethanal", "Diethyl ether"], 0],
        ["Which class of alcohol gives the fastest turbidity in the Lucas test at room temperature?", ["Primary", "Secondary", "Tertiary", "All at the same rate"], 2],
        ["Phenol reacts with bromine water readily to form a pale solid of:", ["2,4,6-Tribromophenol", "Bromobenzene only", "Benzoic acid", "Cyclohexanol"], 0],
        ["Carboxylation of sodium phenoxide followed by acid work-up can yield:", ["Salicylic acid", "Benzyl alcohol", "Anisole", "Acetophenone"], 0],
        ["Treatment of phenol with chloroform and aqueous base, followed by acidification, can produce:", ["Salicylaldehyde", "Benzaldehyde", "Phenyl acetate", "Cyclohexanone"], 0],
        ["Williamson ether synthesis works best when its alkyl halide partner is:", ["Primary", "Highly hindered tertiary", "Aryl chloride", "Vinyl chloride"], 0],
        ["When an unsymmetrical ether is cleaved with excess HI, iodide usually attacks the less hindered side by:", ["SN2 displacement", "Electrophilic addition", "Radical coupling", "Aldol addition"], 0],
        ["A positive ferric-chloride colour test is commonly used to indicate:", ["A phenolic –OH group", "A carbon-carbon triple bond", "An alkane", "A primary amide"], 0],
        ["A convenient systematic name for CH₃OCH₂CH₃ is:", ["Methoxyethane", "Ethoxyethene", "Ethyl methanol", "Dimethyl ether"], 0],
        ["Acid-catalysed dehydration of an alcohol generally forms:", ["An alkene", "An amine", "An ester only", "A carboxylic acid"], 0],
        ["Which alcohol is most resistant to oxidation under ordinary conditions because it lacks a hydrogen on the carbon bearing –OH?", ["Methanol", "Propan-1-ol", "Propan-2-ol", "2-Methylpropan-2-ol"], 3],
      ],
    },
    {
      id: "aldehydes-ketones-acids",
      questions: [
        ["A positive Tollens test is commonly observed with:", ["Ethanal", "Propanone", "Benzophenone", "Cyclohexanone"], 0],
        ["An aliphatic aldehyde gives a brick-red precipitate with Fehling solution because Cu²⁺ is reduced to:", ["Cu₂O", "CuCl₂", "CuO₂", "CuSO₄"], 0],
        ["In nucleophilic addition to a carbonyl group, the nucleophile attacks the:", ["Electrophilic carbonyl carbon", "Oxygen nucleus", "Alpha hydrogen only", "Carbonyl oxygen nucleus"], 0],
        ["Reduction of propanone with NaBH₄ gives:", ["Propan-2-ol", "Propan-1-ol", "Propanoic acid", "Propane"], 0],
        ["Which compound can undergo self-aldol addition under suitable basic conditions?", ["Ethanal", "Methanal", "Benzaldehyde", "2,2-Dimethylpropanal"], 0],
        ["Aldehydes without an alpha hydrogen can undergo disproportionation in concentrated base by the:", ["Cannizzaro reaction", "Wurtz reaction", "Hofmann reaction", "Finkelstein reaction"], 0],
        ["Which compound usually does not reduce Tollens reagent under standard test conditions?", ["Propanal", "Benzaldehyde", "Propanone", "Methanal"], 2],
        ["Ethanoic acid reacts with sodium hydrogencarbonate to release:", ["CO₂ gas", "H₂ gas", "O₂ gas", "Cl₂ gas"], 0],
        ["Carboxylic acids are relatively acidic because their conjugate base:", ["Distributes negative charge over two oxygen atoms", "Places all charge on carbon", "Has no resonance forms", "Immediately loses an electron"], 0],
        ["Combining a carboxylic acid and an alcohol with an acid catalyst commonly forms:", ["An ester and water", "An amide and hydrogen", "An ether and oxygen", "An alkene and ammonia"], 0],
        ["Under mild conditions, oxidation of an aldehyde most commonly produces a:", ["Carboxylic acid", "Tertiary alcohol", "Ketone", "Haloalkane"], 0],
        ["Which functional group gives the iodoform test?", ["A methyl ketone group", "A carboxylate ion", "An ether oxygen", "An aromatic nitro group"], 0],
        ["The orange precipitate formed with 2,4-DNP indicates the presence of:", ["A carbonyl group", "A carbon-carbon double bond only", "A primary amine", "A carboxylate salt only"], 0],
        ["The Hell–Volhard–Zelinsky reaction introduces halogen at the:", ["Alpha carbon of a carboxylic acid", "Carbonyl oxygen", "Aromatic para position only", "Terminal methyl of an ether"], 0],
        ["Clemmensen reduction converts an aldehyde or ketone carbonyl group to:", ["A methylene group under acidic conditions", "A carboxylate group", "An ester group", "A diazonium group"], 0],
      ],
    },
    {
      id: "amines",
      questions: [
        ["In aqueous solution, methylamine is generally more basic than ammonia because the methyl group:", ["Donates electron density toward nitrogen", "Removes the nitrogen lone pair", "Makes the molecule ionic", "Has a strong electron-withdrawing effect"], 0],
        ["Aniline is less basic than many aliphatic amines because its nitrogen lone pair is:", ["Delocalised into the aromatic ring", "Used to form an N–N triple bond", "Absent from the molecule", "Held by a metal ion"], 0],
        ["The carbylamine test is given by primary amines heated with chloroform and:", ["Alcoholic KOH", "Dilute HCl only", "Bromine water", "Sodium bicarbonate"], 0],
        ["A primary aliphatic amine reacts with nitrous acid to release:", ["Nitrogen gas", "Chlorine gas", "Carbon monoxide", "Sulfur dioxide"], 0],
        ["Aromatic diazonium salts are usually prepared from aniline at:", ["0–5 °C", "25–30 °C", "60–70 °C", "Above 150 °C"], 0],
        ["Coupling a benzenediazonium salt with phenol can produce a coloured:", ["Azo compound", "Carboxylic acid", "Grignard reagent", "Peptide"], 0],
        ["The Hofmann bromamide reaction gives a primary amine whose carbon skeleton has:", ["One fewer carbon than the amide", "One extra carbon than the amide", "The same carbon count and a carbonyl group", "Twice as many carbons"], 0],
        ["In the Hinsberg separation, a secondary amine forms a sulfonamide that is generally:", ["Insoluble in aqueous alkali", "Readily soluble in aqueous alkali", "A diazonium salt", "A carboxylate"], 0],
        ["Aniline with excess bromine water typically forms:", ["2,4,6-Tribromoaniline", "Bromobenzene only", "Nitrobenzene", "Benzoic acid"], 0],
        ["In the Sandmeyer reaction, a benzenediazonium salt treated with CuCl gives:", ["Chlorobenzene", "Phenol", "Aniline", "Benzyl alcohol"], 0],
        ["The nitrogen atom in a simple amine usually has which molecular shape?", ["Trigonal pyramidal", "Linear", "Square planar", "Tetrahedral with four bonds"], 0],
        ["Amides are generally less basic than amines because the nitrogen lone pair in an amide is:", ["Delocalised toward the carbonyl group", "Completely absent", "Transferred to a halogen", "Part of a free radical"], 0],
        ["Gabriel synthesis is a standard route to prepare:", ["Primary aliphatic amines", "Tertiary aromatic amines", "Aldehydes", "Carboxylic acids"], 0],
        ["A tertiary amine can be distinguished from a primary amine because it:", ["Lacks an N–H bond", "Contains no nitrogen lone pair", "Always contains a carbonyl", "Cannot accept a proton"], 0],
        ["When an amine accepts a proton, its immediate product is an:", ["Ammonium ion", "Alkoxide ion", "Acyl radical", "Diazonium ion"], 0],
      ],
    },
    {
      id: "biomolecules",
      questions: [
        ["Glucose is classified as a:", ["Aldohexose", "Ketohexose", "Aldopentose", "Ketotriose"], 0],
        ["Fructose is a:", ["Ketohexose", "Aldohexose", "Ketopentose", "Aldotetrose"], 0],
        ["Sucrose is non-reducing because its glycosidic linkage involves:", ["Both anomeric carbon atoms", "No oxygen atoms", "Only a terminal methyl group", "An amino group"], 0],
        ["Maltose can act as a reducing sugar because it retains:", ["A free anomeric carbon", "A peptide bond", "A phosphate backbone", "Two ketone groups"], 0],
        ["The principal storage polysaccharide in plants is:", ["Starch", "Cellulose", "Glycogen", "Chitin"], 0],
        ["Cellulose consists mainly of glucose units joined by:", ["β(1→4) glycosidic bonds", "α(1→6) peptide bonds", "Phosphodiester bonds", "Disulfide bridges"], 0],
        ["The major branched glucose-storage polymer in animals is:", ["Glycogen", "Cellulose", "Sucrose", "Ribose"], 0],
        ["A peptide bond is chemically a(n):", ["Amide linkage", "Ether linkage", "Phosphodiester linkage", "Glycosidic linkage"], 0],
        ["Proteins are polymers assembled from:", ["Amino acids", "Fatty acids only", "Nucleotides only", "Monosaccharides only"], 0],
        ["Enzymes accelerate biochemical reactions mainly by:", ["Lowering activation energy", "Changing the reaction's equilibrium constant", "Being permanently consumed", "Increasing the product's free energy"], 0],
        ["Vitamin C is also known as:", ["Ascorbic acid", "Retinol", "Calciferol", "Thiamine"], 0],
        ["Severe vitamin D deficiency in children can cause:", ["Rickets", "Scurvy", "Night blindness", "Pernicious anaemia"], 0],
        ["Which nitrogenous base occurs in DNA but is replaced by uracil in RNA?", ["Thymine", "Uracil", "Guanine", "Cytosine"], 0],
        ["Which base is normally found in RNA in place of thymine?", ["Uracil", "Adenine", "Guanine", "Cytosine"], 0],
        ["In the usual DNA base-pairing pattern, guanine pairs with:", ["Cytosine", "Adenine", "Thymine", "Uracil"], 0],
      ],
    },
  ];

  return topics.flatMap(({ id, questions }) =>
    questions.map(([prompt, options, answer], index) => ({
      id: `${id}-${String(index + 1).padStart(2, "0")}`,
      prompt,
      options,
      answer,
    }))
  );
}

const chemistryQuestionBank = createChemistryQuestionBank();

const sidebar = document.querySelector("#sidebar");
const menuToggle = document.querySelector(".menu-toggle");
const taskLayout = document.querySelector(".tasks-layout");
const uploadCard = document.querySelector("#task-upload-card");
const uploadForm = document.querySelector("#task-upload-form");
const publishButton = document.querySelector("#publish-activity");
const formStatus = document.querySelector("#task-form-status");
const taskList = document.querySelector("#task-list");
const emptyState = document.querySelector("#tasks-empty");
const emptyHeading = emptyState.querySelector("h3");
const emptyDescription = emptyState.querySelector("p");
const noResults = document.querySelector("#tasks-no-results");
const loadStatus = document.querySelector("#tasks-load-status");
const taskSearch = document.querySelector("#task-search");
const subjectFilter = document.querySelector("#subject-filter");
const managerCount = document.querySelector("#task-manager-count");
const classLabel = document.querySelector("#tasks-class-label");
const filterButtons = [...document.querySelectorAll("[data-task-filter]")];
const logoutButton = document.querySelector("[data-auth-logout]");
const toast = document.querySelector("#tasks-toast");
const physicsQuiz = document.querySelector("#physics-quiz");
const physicsPaperNote = document.querySelector("#physics-paper-note");
const chemistryQuiz = document.querySelector("#chemistry-quiz");
const chemistryPaperNote = document.querySelector("#chemistry-paper-note");
const mathematicsQuiz = document.querySelector("#mathematics-quiz");
const mathematicsPaperNote = document.querySelector("#mathematics-paper-note");
const physicsQuizProfile = document.querySelector("#physics-quiz-profile");
const physicsQuizQuestion = document.querySelector("#physics-quiz-question");
const physicsQuizPrompt = document.querySelector("#physics-quiz-prompt");
const physicsQuizOptions = document.querySelector("#physics-quiz-options");
const physicsQuizCount = document.querySelector("#physics-quiz-count");
const physicsQuizStatus = document.querySelector("#physics-quiz-status");
const physicsQuizNext = document.querySelector("#physics-quiz-next");
const physicsQuizResults = document.querySelector("#physics-quiz-results");
const physicsQuizScore = document.querySelector("#physics-quiz-score");
const physicsQuizMessage = document.querySelector("#physics-quiz-message");
const physicsQuizReview = document.querySelector("#physics-quiz-review");
const physicsQuizSubmit = document.querySelector("#physics-quiz-submit");
const physicsQuizRetake = document.querySelector("#physics-quiz-retake");
const chemistryQuizProfile = document.querySelector("#chemistry-quiz-profile");
const chemistryQuizProgressStatus = document.querySelector("#chemistry-quiz-progress-status");
const chemistryQuizQuestion = document.querySelector("#chemistry-quiz-question");
const chemistryQuizPrompt = document.querySelector("#chemistry-quiz-prompt");
const chemistryQuizOptions = document.querySelector("#chemistry-quiz-options");
const chemistryQuizCount = document.querySelector("#chemistry-quiz-count");
const chemistryQuizStatus = document.querySelector("#chemistry-quiz-status");
const chemistryQuizNext = document.querySelector("#chemistry-quiz-next");
const chemistryQuizResults = document.querySelector("#chemistry-quiz-results");
const chemistryQuizScore = document.querySelector("#chemistry-quiz-score");
const chemistryQuizMessage = document.querySelector("#chemistry-quiz-message");
const chemistryQuizReview = document.querySelector("#chemistry-quiz-review");
const chemistryQuizSubmit = document.querySelector("#chemistry-quiz-submit");
const chemistryQuizRetake = document.querySelector("#chemistry-quiz-retake");
const mathematicsQuizProfile = document.querySelector("#mathematics-quiz-profile");
const mathematicsQuizProgressStatus = document.querySelector("#mathematics-quiz-progress-status");
const mathematicsQuizQuestion = document.querySelector("#mathematics-quiz-question");
const mathematicsQuizTopic = document.querySelector("#mathematics-quiz-topic");
const mathematicsQuizPrompt = document.querySelector("#mathematics-quiz-prompt");
const mathematicsQuizOptions = document.querySelector("#mathematics-quiz-options");
const mathematicsQuizCount = document.querySelector("#mathematics-quiz-count");
const mathematicsQuizStatus = document.querySelector("#mathematics-quiz-status");
const mathematicsQuizNext = document.querySelector("#mathematics-quiz-next");
const mathematicsQuizResults = document.querySelector("#mathematics-quiz-results");
const mathematicsQuizScore = document.querySelector("#mathematics-quiz-score");
const mathematicsQuizMessage = document.querySelector("#mathematics-quiz-message");
const mathematicsQuizReview = document.querySelector("#mathematics-quiz-review");
const mathematicsQuizSubmit = document.querySelector("#mathematics-quiz-submit");
const mathematicsQuizRetake = document.querySelector("#mathematics-quiz-retake");
let currentUser;
let dailyTestRecord = null;
let dailyTestStartedThisSession = false;
let dailyTestLoadError = "";
let dailyTestLoadRequest = 0;
let currentClassName = "";
let activities = [];
let activeFilter = "all";
let activeSubject = "all";
let loadFailed = false;
let adminCheckFailed = false;
let profileLoadFailed = false;
let toastTimeout;
let physicsQuizIndex = 0;
let physicsQuizAnswers = Array(physicsQuestions.length).fill(null);
let physicsQuizComplete = false;
let chemistryQuizIndex = 0;
let chemistryQuizQuestions = [];
let chemistryQuizAnswers = [];
let chemistryQuizComplete = false;
let chemistryQuizBatchRecorded = false;
let seenChemistryQuestionIds = new Set();
let chemistryProgressError = "";
let chemistryProgressNotice = "";
let mathematicsQuizIndex = 0;
let mathematicsQuizQuestions = [];
let mathematicsQuizAnswers = [];
let mathematicsQuizComplete = false;
let mathematicsQuizBatchRecorded = false;
let seenMathematicsQuestionIds = new Set();
let mathematicsProgressError = "";
let mathematicsProgressNotice = "";

function userCollection(name) {
  return collection(db, "users", currentUser.uid, name);
}


function getTodayKey() {
  const today = new Date();

  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function dailyTestDocument() {
  return doc(
    db,
    "users",
    currentUser.uid,
    "dailyTests",
    getTodayKey()
  );
}


async function loadDailyTest(subject) {
  const requestId = ++dailyTestLoadRequest;
  if (!["physics", "chemistry", "mathematics"].includes(subject)) {
    dailyTestRecord = null;
    dailyTestStartedThisSession = false;
    dailyTestLoadError = "";
    return;
  }

  try {
    const snapshot = await getDoc(dailyTestDocument());
    let record = snapshot.exists() ? snapshot.data() : null;
    if (!record) {
      const legacySnapshots = await Promise.all(
        ["physics", "chemistry", "mathematics"].map((legacySubject) =>
          getDoc(doc(
            db,
            "users",
            currentUser.uid,
            "dailyTests",
            `${getTodayKey()}_${legacySubject}`
          ))
        )
      );
      const legacyRecords = legacySnapshots
        .filter((legacySnapshot) => legacySnapshot.exists())
        .map((legacySnapshot) => legacySnapshot.data());
      const legacyRecord = legacyRecords.find((record) => record.status === "completed")
        || legacyRecords[0];
      record = legacyRecord || null;
    }

    if (requestId !== dailyTestLoadRequest) return;
    dailyTestRecord = record;
    dailyTestStartedThisSession = dailyTestRecord?.status === "started";

    dailyTestLoadError = "";
  } catch (error) {
    if (requestId !== dailyTestLoadRequest) return;
    dailyTestLoadError = "Couldn't check today's test. Please refresh.";
    console.error("Could not load today's test:", error);
  }
}

async function completeDailyTest(subject, score, total, passed, review) {
  try {
    await setDoc(
      dailyTestDocument(),
      {
        subject,
        dateKey: getTodayKey(),
        status: "completed",
        startedAt: dailyTestRecord?.startedAt || serverTimestamp(),
        score,
        total,
        passed,
        review,
        completedAt: serverTimestamp()
      },
      { merge: true }
    );

    dailyTestRecord = {
      ...dailyTestRecord,
      subject,
      dateKey: getTodayKey(),
      status: "completed",
      score,
      total,
      passed,
      review,
    };
    dailyTestStartedThisSession = false;

    return true;
  } catch (error) {
    console.error("Could not complete daily test:", error);
    return false;
  }
}

async function reserveDailyTest(subject) {
  const todayKey = getTodayKey();

  const testRef = dailyTestDocument();

  try {
    await runTransaction(db, async (transaction) => {
      const snapshot = await transaction.get(testRef);

      if (snapshot.exists()) {
        throw new Error("DAILY_TEST_ALREADY_USED");
      }

      const legacySnapshots = await Promise.all(
        ["physics", "chemistry", "mathematics"].map((legacySubject) =>
          transaction.get(doc(
            db,
            "users",
            currentUser.uid,
            "dailyTests",
            `${todayKey}_${legacySubject}`
          ))
        )
      );
      if (legacySnapshots.some((legacySnapshot) => legacySnapshot.exists())) {
        throw new Error("DAILY_TEST_ALREADY_USED");
      }

      transaction.set(testRef, {
        subject: subject,
        dateKey: todayKey,
        status: "started",
        startedAt: serverTimestamp()
      });
    });

    dailyTestRecord = {
      subject,
      dateKey: todayKey,
      status: "started"
    };
    dailyTestStartedThisSession = true;
    return true;

  } catch (error) {
    if (error.message === "DAILY_TEST_ALREADY_USED") {
      await loadDailyTest(subject);
    } else {
      dailyTestLoadError = "Couldn't reserve today's test. Please try again.";
      console.error("Daily test reservation failed:", error);
    }

    return false;
  }
}

function canAccessDailyTest(subject) {
  if (!isClassTwelve(currentClassName)) {
    return true;
  }

  if (dailyTestLoadError) {
    return false;
  }

  if (!dailyTestRecord || dailyTestRecord.dateKey !== getTodayKey()) {
    return false;
  }

  return dailyTestStartedThisSession &&
    dailyTestRecord.subject === subject;
}

function createQuizReview(questions, answers) {
  return questions.map((question, index) => ({
    prompt: question.prompt,
    selectedAnswer: question.options[answers[index]],
    correctAnswer: question.options[question.answer],
    correct: answers[index] === question.answer,
  }));
}

function renderQuizReview(reviewList, review) {
  reviewList.replaceChildren();
  review.forEach((entry, index) => {
    if (!entry || typeof entry.prompt !== "string") return;
    const item = document.createElement("li");
    const correct = entry.correct === true;
    item.className = correct ? "correct" : "incorrect";

    const prompt = document.createElement("strong");
    prompt.textContent = `${index + 1}. ${entry.prompt}`;

    const result = document.createElement("span");
    const selectedAnswer = typeof entry.selectedAnswer === "string"
      ? entry.selectedAnswer
      : "No answer recorded";
    const correctAnswer = typeof entry.correctAnswer === "string"
      ? entry.correctAnswer
      : "Unavailable";
    result.textContent = correct
      ? `Correct — ${correctAnswer}`
      : `Incorrect — your answer: ${selectedAnswer} · Correct answer: ${correctAnswer}`;

    item.append(prompt, result);
    reviewList.append(item);
  });
}

function renderSavedDailyTestResult(
  subject,
  question,
  results,
  count,
  score,
  message,
  progressStatus,
  retakeButton,
  submitButton,
) {
  if (dailyTestRecord?.status !== "completed") {
    return false;
  }

  question.hidden = true;
  results.hidden = false;
  count.hidden = true;
  if (progressStatus) progressStatus.hidden = true;
  if (retakeButton) retakeButton.hidden = true;
  const sameSubject = dailyTestRecord.subject === subject;
  const showCompletedSubmit = sameSubject
    && dailyTestRecord.passed === true
    && !dailyTestRecord.completedByActivity;
  if (submitButton) {
    submitButton.hidden = !showCompletedSubmit;
    submitButton.disabled = showCompletedSubmit;
    const submitLabel = submitButton.querySelector(".physics-quiz-submit-label");
    if (submitLabel) {
      submitLabel.textContent = showCompletedSubmit ? "Task completed" : "Submit task";
    }
  }
  renderQuizReview(
    results.querySelector(".physics-quiz-review"),
    dailyTestRecord.completedByActivity || !Array.isArray(dailyTestRecord.review)
      ? []
      : dailyTestRecord.review
  );
  score.textContent = dailyTestRecord.completedByActivity
    ? "TODAY'S TASK COMPLETED"
    : sameSubject && Number.isFinite(dailyTestRecord.score)
      ? `Correct: ${dailyTestRecord.score} · Wrong: ${dailyTestRecord.total - dailyTestRecord.score} (${dailyTestRecord.score}/${dailyTestRecord.total})`
      : dailyTestRecord.passed === false
        ? "TODAY'S QUIZ USED"
        : "TODAY'S TASK COMPLETED";
  message.textContent = dailyTestRecord.completedByActivity || dailyTestRecord.passed === true
    ? sameSubject
      ? "Today's task is completed. Visit tomorrow."
      : `Today's ${subjectLabel(dailyTestRecord.subject)} task is completed. Visit tomorrow.`
    : dailyTestRecord.passed === false
      ? sameSubject
        ? "You did not pass. Today's quiz is used; visit tomorrow."
        : `Today's ${subjectLabel(dailyTestRecord.subject)} quiz is used. Visit tomorrow.`
      : "Today's task is completed. Visit tomorrow.";
  return true;
}

async function submitSubjectTask(
  subject,
  score,
  total,
  review,
  submitButton,
  retakeButton,
  message
) {
  if (score < 5) return;
  const submitLabel = submitButton.querySelector(".physics-quiz-submit-label");
  submitButton.disabled = true;
  if (submitLabel) submitLabel.textContent = "Submitting...";
  message.textContent = "Submitting your result…";
  const saved = await completeDailyTest(subject, score, total, true, review);
  if (!saved) {
    message.textContent = "Your result couldn't be saved. Check your connection and published Firestore rules, then try again.";
    if (submitLabel) submitLabel.textContent = "Submit task";
    submitButton.disabled = false;
    return;
  }
  message.textContent = "Your task for today is completed. Visit again tomorrow.";
  if (submitLabel) submitLabel.textContent = "Task completed";
  retakeButton.hidden = true;

  const subjectTasks = activities.filter((activity) => activity.subject === subject);
  const todayKey = getTodayKey();
  let activityStatusSaveFailed = false;
  try {
    await Promise.all(
      subjectTasks.map((activity) =>
        setDoc(
          doc(
            db,
            "users",
            currentUser.uid,
            "taskCompletions",
            activity.id
          ),
          {
            taskId: activity.id,
            date: todayKey,
            completed: true,
            completedAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          }
        )
      )
    );
    subjectTasks.forEach((activity) => {
      activity.completed = true;
    });
  } catch (error) {
    activityStatusSaveFailed = true;
    console.error(`Could not save ${subject} activity completion:`, error);
  }

  activeFilter = "completed";
  filterButtons.forEach((filter) => {
    const isActive = filter.dataset.taskFilter === activeFilter;
    filter.classList.toggle("active", isActive);
    filter.setAttribute("aria-pressed", String(isActive));
  });
  renderTasks();
  showToast(activityStatusSaveFailed
    ? "Task submitted, but some class activity statuses couldn't be updated."
    : `Today's ${subjectLabel(subject)} task completed!`);
}

function syncDailyTestWithCompletedActivity() {
  if (!isClassTwelve(currentClassName)) return;
  const completedActivity = activities.find((activity) => activity.completed);
  if (!completedActivity || dailyTestRecord?.passed === true) return;

  dailyTestRecord = {
    ...dailyTestRecord,
    subject: completedActivity.subject,
    dateKey: getTodayKey(),
    status: "completed",
    completedByActivity: true,
  };
  dailyTestStartedThisSession = false;
}

function setFormStatus(message, isError = false) {
  formStatus.textContent = message;
  formStatus.classList.toggle("error", isError);
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("visible");
  window.clearTimeout(toastTimeout);
  toastTimeout = window.setTimeout(() => toast.classList.remove("visible"), 3200);
}

function setUserIdentity(user) {
  const name = user.displayName || user.email || "Student";
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2)
    .map((part) => part[0].toLocaleUpperCase()).join("") || "ST";
  document.querySelector("[data-user-name]").textContent = name;
  document.querySelector("[data-user-avatar]").textContent = initials;
  document.querySelector("[data-user-avatar-top]").textContent = initials;
}

function categoryLabel(category) {
  const labels = {
    questions: "Questions",
    "study-hours": "Study hours",
    "paper-solving": "Paper solving",
    practice: "Practice",
    other: "Other",
  };
  return labels[category] || "Study activity";
}

function subjectLabel(subject) {
  const labels = {
    physics: "Physics",
    chemistry: "Chemistry",
    mathematics: "Mathematics",
  };
  return labels[subject] || "Subject";
}

function formatDueDate(date) {
  if (!date) return "";
  const parsed = new Date(`${date}T12:00:00`);
  return Number.isNaN(parsed.getTime())
    ? `Due ${date}`
    : `Due ${new Intl.DateTimeFormat(undefined, {
      month: "short",
      day: "numeric",
      year: "numeric",
    }).format(parsed)}`;
}

function updateCounts() {
  const completed = activities.filter((activity) => activity.completed).length;
  const open = activities.length - completed;
  managerCount.textContent = `${activities.length} activit${activities.length === 1 ? "y" : "ies"}`;
  document.querySelector('[data-filter-count="all"]').textContent = String(activities.length);
  document.querySelector('[data-filter-count="open"]').textContent = String(open);
  document.querySelector('[data-filter-count="completed"]').textContent = String(completed);
  document.querySelector("[data-task-count]").textContent = String(open);
}

function isClassTwelve(className) {
  return /\b(?:12(?:th)?|xii)\b/i.test(className);
}

function shuffleArray(items) {
  const shuffled = [...items];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
  }
  return shuffled;
}

function createQuizQuestion(question) {
  const shuffledOptions = shuffleArray(
    question.options.map((option, index) => ({ option, index }))
  );

  return {
    ...question,
    options: shuffledOptions.map(({ option }) => option),
    answer: shuffledOptions.findIndex(({ index }) => index === question.answer),
  };
}

function chemistryQuizProgressDocument() {
  return doc(db, "users", currentUser.uid, "quizProgress", "chemistry-class-12");
}

async function startNextChemistryQuiz() {
  let unseenQuestions = chemistryQuestionBank.filter(
    (question) => !seenChemistryQuestionIds.has(question.id)
  );
  let startedNewCycle = false;

  if (!unseenQuestions.length) {
    try {
      await setDoc(chemistryQuizProgressDocument(), {
        seenQuestionIds: [],
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      chemistryProgressError = "Couldn't reset your question history. Check your connection and try again.";
      console.error("Could not reset Chemistry quiz history:", error);
      renderChemistryQuiz();
      return false;
    }

    seenChemistryQuestionIds = new Set();
    unseenQuestions = chemistryQuestionBank;
    startedNewCycle = true;
  }

  chemistryQuizQuestions = shuffleArray(unseenQuestions)
    .slice(0, 10)
    .map(createQuizQuestion);
  chemistryQuizAnswers = Array(chemistryQuizQuestions.length).fill(null);
  chemistryQuizIndex = 0;
  chemistryQuizComplete = false;
  chemistryQuizBatchRecorded = false;
  chemistryProgressError = "";
  chemistryProgressNotice = startedNewCycle
    ? "You've completed every question. A new round has started."
    : "";
  renderChemistryQuiz();
  return true;
}

async function recordChemistryQuizBatch() {
  const updatedQuestionIds = new Set(seenChemistryQuestionIds);
  chemistryQuizQuestions.forEach((question) => updatedQuestionIds.add(question.id));

  try {
    await setDoc(chemistryQuizProgressDocument(), {
      seenQuestionIds: [...updatedQuestionIds],
      updatedAt: serverTimestamp(),
    });
    seenChemistryQuestionIds = updatedQuestionIds;
    chemistryQuizBatchRecorded = true;
    chemistryProgressError = "";
    return true;
  } catch (error) {
    chemistryProgressError = "Couldn't save your question history. Check your connection before starting another quiz.";
    console.error("Could not save Chemistry quiz history:", error);
    return false;
  }
}

async function loadChemistryQuizProgress() {
  try {
    const progressSnapshot = await getDoc(chemistryQuizProgressDocument());
    if (progressSnapshot.exists()) {
      const savedQuestionIds = progressSnapshot.data().seenQuestionIds;
      if (!Array.isArray(savedQuestionIds)
        || savedQuestionIds.some((id) => typeof id !== "string")) {
        throw new Error("Saved Chemistry quiz history has an invalid format.");
      }

      const questionIds = new Set(chemistryQuestionBank.map((question) => question.id));
      seenChemistryQuestionIds = new Set(
        savedQuestionIds.filter((id) => questionIds.has(id))
      );
    } else {
      seenChemistryQuestionIds = new Set();
    }

    return startNextChemistryQuiz();
  } catch (error) {
    chemistryProgressError = "Couldn't load your question history. Refresh the page to try again.";
    console.error("Could not load Chemistry quiz history:", error);
    renderChemistryQuiz();
    return false;
  }
}

function mathematicsQuizProgressDocument() {
  return doc(db, "users", currentUser.uid, "quizProgress", "mathematics-class-12");
}

async function startNextMathematicsQuiz() {
  let unseenQuestions = mathematicsQuestionBank.filter(
    (question) => !seenMathematicsQuestionIds.has(question.id)
  );
  let startedNewCycle = false;

  if (!unseenQuestions.length) {
    try {
      await setDoc(mathematicsQuizProgressDocument(), {
        seenQuestionIds: [],
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      mathematicsProgressError = "Couldn't reset your Mathematics question history. Check your connection and try again.";
      console.error("Could not reset Mathematics quiz history:", error);
      renderMathematicsQuiz();
      return false;
    }

    seenMathematicsQuestionIds = new Set();
    unseenQuestions = mathematicsQuestionBank;
    startedNewCycle = true;
  }

  mathematicsQuizQuestions = shuffleArray(unseenQuestions)
    .slice(0, 10)
    .map(createQuizQuestion);
  mathematicsQuizAnswers = Array(mathematicsQuizQuestions.length).fill(null);
  mathematicsQuizIndex = 0;
  mathematicsQuizComplete = false;
  mathematicsQuizBatchRecorded = false;
  mathematicsProgressError = "";
  mathematicsProgressNotice = startedNewCycle
    ? "You've completed every question. A new round has started."
    : "";
  renderMathematicsQuiz();
  return true;
}

async function recordMathematicsQuizBatch() {
  const updatedQuestionIds = new Set(seenMathematicsQuestionIds);
  mathematicsQuizQuestions.forEach((question) => updatedQuestionIds.add(question.id));

  try {
    await setDoc(mathematicsQuizProgressDocument(), {
      seenQuestionIds: [...updatedQuestionIds],
      updatedAt: serverTimestamp(),
    });
    seenMathematicsQuestionIds = updatedQuestionIds;
    mathematicsQuizBatchRecorded = true;
    mathematicsProgressError = "";
    return true;
  } catch (error) {
    mathematicsProgressError = "Couldn't save your question history. Check your connection before starting another quiz.";
    console.error("Could not save Mathematics quiz history:", error);
    return false;
  }
}

async function loadMathematicsQuizProgress() {
  try {
    const progressSnapshot = await getDoc(mathematicsQuizProgressDocument());
    if (progressSnapshot.exists()) {
      const savedQuestionIds = progressSnapshot.data().seenQuestionIds;
      if (!Array.isArray(savedQuestionIds)
        || savedQuestionIds.some((id) => typeof id !== "string")) {
        throw new Error("Saved Mathematics quiz history has an invalid format.");
      }

      const questionIds = new Set(mathematicsQuestionBank.map((question) => question.id));
      seenMathematicsQuestionIds = new Set(
        savedQuestionIds.filter((id) => questionIds.has(id))
      );
    } else {
      seenMathematicsQuestionIds = new Set();
    }

    return startNextMathematicsQuiz();
  } catch (error) {
    mathematicsProgressError = "Couldn't load your question history. Refresh the page to try again.";
    console.error("Could not load Mathematics quiz history:", error);
    renderMathematicsQuiz();
    return false;
  }
}


function renderPhysicsQuiz() {
  const hasClassTwelvePaper = isClassTwelve(currentClassName);

  physicsQuiz.hidden = activeSubject !== "physics" || !hasClassTwelvePaper;
  physicsPaperNote.hidden = activeSubject !== "physics" || !currentClassName || hasClassTwelvePaper;

 if (physicsQuiz.hidden) return;

if (renderSavedDailyTestResult(
  "physics",
  physicsQuizQuestion,
  physicsQuizResults,
  physicsQuizCount,
  physicsQuizScore,
  physicsQuizMessage,
  null,
  physicsQuizRetake,
  physicsQuizSubmit
)) return;

if (!canAccessDailyTest("physics")) {
  physicsQuizQuestion.hidden = true;
  physicsQuizResults.hidden = false;
  physicsQuizCount.hidden = true;

  physicsQuizScore.textContent = "DAILY TEST UNAVAILABLE";
  physicsQuizMessage.textContent = dailyTestLoadError
    ? dailyTestLoadError
    : dailyTestRecord?.subject
      ? `Today's task is reserved for ${subjectLabel(dailyTestRecord.subject)}. Select that subject to continue, or visit tomorrow.`
      : "Today's test is not reserved yet. Select this subject again.";

  physicsQuizRetake.hidden = true;
  physicsQuizReview.replaceChildren();
  return;
}

physicsQuizProfile.textContent =
  `Matched to your profile class: ${currentClassName} · Physics`;
  // Check whether Physics is already completed today
  const completedToday = activities.some(
    (activity) =>
      activity.subject === "physics" && activity.completed === true
  );

  if (completedToday) {
    physicsQuizQuestion.hidden = true;
    physicsQuizResults.hidden = false;
    physicsQuizCount.hidden = true;

    physicsQuizScore.textContent = "TASK COMPLETED TODAY ✓";
    physicsQuizMessage.textContent =
      "You have already completed today's Physics task. Come back tomorrow!";

    physicsQuizReview.replaceChildren();
    return;
  }

  physicsQuizQuestion.hidden = physicsQuizComplete;
  physicsQuizResults.hidden = !physicsQuizComplete;
  physicsQuizCount.hidden = physicsQuizComplete;

  if (physicsQuizComplete) return;

  const question = physicsQuestions[physicsQuizIndex];

  physicsQuizCount.textContent =
    `Question ${physicsQuizIndex + 1} of ${physicsQuestions.length}`;

  physicsQuizPrompt.textContent = question.prompt;
  physicsQuizNext.disabled = physicsQuizAnswers[physicsQuizIndex] === null;

  physicsQuizNext.textContent =
    physicsQuizIndex === physicsQuestions.length - 1
      ? "See results →"
      : "Next question →";

  physicsQuizStatus.textContent = physicsQuizNext.disabled
    ? "Choose an answer to continue."
    : "Answer selected. Continue when ready.";

  physicsQuizOptions.replaceChildren();

  question.options.forEach((option, optionIndex) => {
    const label = document.createElement("label");
    label.className = "physics-quiz-option";

    const input = document.createElement("input");
    input.type = "radio";
    input.name = "physics-quiz-answer";
    input.value = String(optionIndex);
    input.checked = physicsQuizAnswers[physicsQuizIndex] === optionIndex;

    label.classList.toggle("selected", input.checked);

    input.addEventListener("change", () => {
      physicsQuizAnswers[physicsQuizIndex] = optionIndex;
      physicsQuizNext.disabled = false;
      physicsQuizStatus.textContent = "Answer selected. Continue when ready.";

      physicsQuizOptions.querySelectorAll(".physics-quiz-option")
        .forEach((optionLabel) => optionLabel.classList.remove("selected"));

      label.classList.add("selected");
    });

    const text = document.createElement("span");
    text.textContent = option;

    label.append(input, text);
    physicsQuizOptions.append(label);
  });
}

function showPhysicsQuizResults() {
  physicsQuizComplete = true;
  const score = physicsQuestions.reduce(
    (total, question, index) =>
      total + Number(physicsQuizAnswers[index] === question.answer),
    0
  );
  const passed = score >= 5;
  physicsQuizScore.textContent =
    `Correct: ${score} · Wrong: ${physicsQuestions.length - score} (${score}/${physicsQuestions.length})`;
  physicsQuizMessage.textContent = passed
    ? "You passed. Submit your result to complete today's task."
    : "You need at least 5 correct to pass. Review your answers and try again.";
  renderQuizReview(physicsQuizReview, createQuizReview(physicsQuestions, physicsQuizAnswers));
  physicsQuizQuestion.hidden = true;
  physicsQuizResults.hidden = false;
  physicsQuizCount.hidden = true;
  physicsQuizSubmit.hidden = !passed;
  physicsQuizRetake.hidden = passed;
}

function resetPhysicsQuiz() {
  physicsQuizIndex = 0;
  physicsQuizAnswers = Array(physicsQuestions.length).fill(null);
  physicsQuizComplete = false;
  renderPhysicsQuiz();
}

function renderChemistryQuiz() {
  const hasClassTwelvePaper = isClassTwelve(currentClassName);
  chemistryQuiz.hidden = activeSubject !== "chemistry" || !hasClassTwelvePaper;
  chemistryPaperNote.hidden = activeSubject !== "chemistry" || !currentClassName || hasClassTwelvePaper;
  if (chemistryQuiz.hidden) return;
  if (renderSavedDailyTestResult(
    "chemistry",
    chemistryQuizQuestion,
    chemistryQuizResults,
    chemistryQuizCount,
    chemistryQuizScore,
    chemistryQuizMessage,
    chemistryQuizProgressStatus,
    chemistryQuizRetake,
    chemistryQuizSubmit
  )) return;
  if (!canAccessDailyTest("chemistry")) {
  chemistryQuizQuestion.hidden = true;
  chemistryQuizResults.hidden = true;
  chemistryQuizCount.hidden = true;

  chemistryQuizProgressStatus.hidden = false;
  chemistryQuizProgressStatus.textContent = dailyTestLoadError
    ? dailyTestLoadError
    : dailyTestRecord?.subject
      ? `Today's task is reserved for ${subjectLabel(dailyTestRecord.subject)}. Select that subject to continue, or visit tomorrow.`
      : "Select Chemistry to reserve today's test.";

  return;
}

chemistryQuizProfile.textContent =
  `Matched to your profile class: ${currentClassName} · Chemistry`;
  chemistryQuizProgressStatus.textContent = chemistryProgressError || chemistryProgressNotice;
  chemistryQuizProgressStatus.hidden = !chemistryProgressError && !chemistryProgressNotice;
  chemistryQuizQuestion.hidden = chemistryQuizComplete || Boolean(chemistryProgressError);
  chemistryQuizResults.hidden = !chemistryQuizComplete;
  chemistryQuizCount.hidden = chemistryQuizComplete;
  if (chemistryQuizComplete || chemistryProgressError || !chemistryQuizQuestions.length) return;

  const question = chemistryQuizQuestions[chemistryQuizIndex];
  chemistryQuizCount.textContent = `Question ${chemistryQuizIndex + 1} of ${chemistryQuizQuestions.length}`;
  chemistryQuizPrompt.textContent = question.prompt;
  chemistryQuizNext.disabled = chemistryQuizAnswers[chemistryQuizIndex] === null;
  chemistryQuizNext.textContent = chemistryQuizIndex === chemistryQuizQuestions.length - 1
    ? "See results →"
    : "Next question →";
  chemistryQuizStatus.textContent = chemistryQuizNext.disabled
    ? "Choose an answer to continue."
    : "Answer selected. Continue when ready.";
  chemistryQuizOptions.replaceChildren();

  question.options.forEach((option, optionIndex) => {
    const label = document.createElement("label");
    label.className = "physics-quiz-option";
    const input = document.createElement("input");
    input.type = "radio";
    input.name = "chemistry-quiz-answer";
    input.value = String(optionIndex);
    input.checked = chemistryQuizAnswers[chemistryQuizIndex] === optionIndex;
    label.classList.toggle("selected", input.checked);
    input.addEventListener("change", () => {
      chemistryQuizAnswers[chemistryQuizIndex] = optionIndex;
      chemistryQuizNext.disabled = false;
      chemistryQuizStatus.textContent = "Answer selected. Continue when ready.";
      chemistryQuizOptions.querySelectorAll(".physics-quiz-option")
        .forEach((optionLabel) => optionLabel.classList.remove("selected"));
      label.classList.add("selected");
    });
    const text = document.createElement("span");
    text.textContent = option;
    label.append(input, text);
    chemistryQuizOptions.append(label);
  });
}

async function showChemistryQuizResults() {
  chemistryQuizComplete = true;
  const score = chemistryQuizQuestions.reduce(
    (total, question, index) =>
      total + Number(chemistryQuizAnswers[index] === question.answer),
    0
  );
  const passed = score >= 5;
  chemistryQuizScore.textContent =
    `Correct: ${score} · Wrong: ${chemistryQuizQuestions.length - score} (${score}/${chemistryQuizQuestions.length})`;
  chemistryQuizMessage.textContent = passed
    ? "You passed. Submit your result to complete today's task."
    : "You need at least 5 correct to pass. Review your answers and try again.";
  renderQuizReview(
    chemistryQuizReview,
    createQuizReview(chemistryQuizQuestions, chemistryQuizAnswers)
  );
  chemistryQuizSubmit.hidden = !passed;
  chemistryQuizRetake.hidden = passed;

  await recordChemistryQuizBatch();
  renderChemistryQuiz();
}

async function startAnotherChemistryQuiz() {
  if (!chemistryQuizBatchRecorded) {
    const progressSaved = await recordChemistryQuizBatch();
    if (!progressSaved) {
      renderChemistryQuiz();
      return;
    }
  }

  await startNextChemistryQuiz();
}

function renderMathematicsQuiz() {
  const hasClassTwelvePaper = isClassTwelve(currentClassName);
  mathematicsQuiz.hidden = activeSubject !== "mathematics" || !hasClassTwelvePaper;
  mathematicsPaperNote.hidden =
    activeSubject !== "mathematics" || !currentClassName || hasClassTwelvePaper;
  if (mathematicsQuiz.hidden) return;
  if (renderSavedDailyTestResult(
    "mathematics",
    mathematicsQuizQuestion,
    mathematicsQuizResults,
    mathematicsQuizCount,
    mathematicsQuizScore,
    mathematicsQuizMessage,
    mathematicsQuizProgressStatus,
    mathematicsQuizRetake,
    mathematicsQuizSubmit
  )) return;
  if (!canAccessDailyTest("mathematics")) {
  mathematicsQuizQuestion.hidden = true;
  mathematicsQuizResults.hidden = true;
  mathematicsQuizCount.hidden = true;

  mathematicsQuizProgressStatus.hidden = false;
  mathematicsQuizProgressStatus.textContent = dailyTestLoadError
    ? dailyTestLoadError
    : dailyTestRecord?.subject
      ? `Today's task is reserved for ${subjectLabel(dailyTestRecord.subject)}. Select that subject to continue, or visit tomorrow.`
      : "Select Mathematics to reserve today's test.";

  return;
}

mathematicsQuizProfile.textContent =
  `Matched to your profile class: ${currentClassName} · Mathematics`;
  mathematicsQuizProgressStatus.textContent =
    mathematicsProgressError || mathematicsProgressNotice;
  mathematicsQuizProgressStatus.hidden =
    !mathematicsProgressError && !mathematicsProgressNotice;
  mathematicsQuizQuestion.hidden =
    mathematicsQuizComplete || Boolean(mathematicsProgressError);
  mathematicsQuizResults.hidden = !mathematicsQuizComplete;
  mathematicsQuizCount.hidden = mathematicsQuizComplete;
  if (mathematicsQuizComplete || mathematicsProgressError || !mathematicsQuizQuestions.length) return;

  const question = mathematicsQuizQuestions[mathematicsQuizIndex];
  mathematicsQuizTopic.textContent = question.topic;
  mathematicsQuizCount.textContent =
    `Question ${mathematicsQuizIndex + 1} of ${mathematicsQuizQuestions.length}`;
  mathematicsQuizPrompt.textContent = question.prompt;
  mathematicsQuizNext.disabled = mathematicsQuizAnswers[mathematicsQuizIndex] === null;
  mathematicsQuizNext.textContent =
    mathematicsQuizIndex === mathematicsQuizQuestions.length - 1
      ? "See results →"
      : "Next question →";
  mathematicsQuizStatus.textContent = mathematicsQuizNext.disabled
    ? "Choose an answer to continue."
    : "Answer selected. Continue when ready.";
  mathematicsQuizOptions.replaceChildren();

  question.options.forEach((option, optionIndex) => {
    const label = document.createElement("label");
    label.className = "physics-quiz-option";
    const input = document.createElement("input");
    input.type = "radio";
    input.name = "mathematics-quiz-answer";
    input.value = String(optionIndex);
    input.checked = mathematicsQuizAnswers[mathematicsQuizIndex] === optionIndex;
    label.classList.toggle("selected", input.checked);
    input.addEventListener("change", () => {
      mathematicsQuizAnswers[mathematicsQuizIndex] = optionIndex;
      mathematicsQuizNext.disabled = false;
      mathematicsQuizStatus.textContent = "Answer selected. Continue when ready.";
      mathematicsQuizOptions.querySelectorAll(".physics-quiz-option")
        .forEach((optionLabel) => optionLabel.classList.remove("selected"));
      label.classList.add("selected");
    });
    const text = document.createElement("span");
    text.textContent = option;
    label.append(input, text);
    mathematicsQuizOptions.append(label);
  });
}

async function showMathematicsQuizResults() {
  mathematicsQuizComplete = true;
  const score = mathematicsQuizQuestions.reduce(
    (total, question, index) =>
      total + Number(mathematicsQuizAnswers[index] === question.answer),
    0
  );
  const passed = score >= 5;
  mathematicsQuizScore.textContent =
    `Correct: ${score} · Wrong: ${mathematicsQuizQuestions.length - score} (${score}/${mathematicsQuizQuestions.length})`;
  mathematicsQuizMessage.textContent = passed
    ? "You passed. Submit your result to complete today's task."
    : "You need at least 5 correct to pass. Review your answers and try again.";
  renderQuizReview(
    mathematicsQuizReview,
    createQuizReview(mathematicsQuizQuestions, mathematicsQuizAnswers)
  );
  mathematicsQuizSubmit.hidden = !passed;
  mathematicsQuizRetake.hidden = passed;

  await recordMathematicsQuizBatch();
  renderMathematicsQuiz();
}

async function startAnotherMathematicsQuiz() {
  if (!mathematicsQuizBatchRecorded) {
    const progressSaved = await recordMathematicsQuizBatch();
    if (!progressSaved) {
      renderMathematicsQuiz();
      return;
    }
  }

  await startNextMathematicsQuiz();
}

function renderTasks() {
  const search = taskSearch.value.trim().toLocaleLowerCase();
  if (!profileLoadFailed) {
    if (!currentClassName) {
      classLabel.textContent = "Your profile class is needed to match papers and activities.";
    } else if (activeSubject === "all") {
      classLabel.textContent = `Papers and activities for ${currentClassName}`;
    } else {
      classLabel.textContent = `${subjectLabel(activeSubject)} papers and activities for ${currentClassName}`;
    }
  }
  const visibleActivities = activities
    .filter((activity) => {
      if (activeFilter === "open" && activity.completed) return false;
      if (activeFilter === "completed" && !activity.completed) return false;
      if (activeSubject !== "all" && activity.subject !== activeSubject) return false;
      return [activity.title, activity.description, activity.category, activity.subject]
        .some((value) => String(value || "").toLocaleLowerCase().includes(search));
    })
    .sort((a, b) => Number(a.completed) - Number(b.completed)
      || (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));

  taskList.replaceChildren();
  visibleActivities.forEach((activity) => {
    const item = document.createElement("label");
    item.className = "task-item full-task-item";
    item.classList.toggle("completed", Boolean(activity.completed));

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = Boolean(activity.completed);
    checkbox.disabled = loadFailed;
    checkbox.setAttribute(
      "aria-label",
      activity.completed
        ? `Mark ${activity.title} incomplete`
        : `Mark ${activity.title} complete`,
    );
    checkbox.addEventListener("change", () => updateCompletion(activity, checkbox));

    const checkmark = document.createElement("span");
    checkmark.className = "custom-check";

    const copy = document.createElement("span");
    copy.className = "task-text";
    const title = document.createElement("strong");
    title.textContent = activity.title;
    const metadata = document.createElement("small");
    metadata.textContent = [
      subjectLabel(activity.subject),
      categoryLabel(activity.category),
      activity.durationMinutes ? `${activity.durationMinutes} min` : "",
      formatDueDate(activity.dueDate),
    ].filter(Boolean).join(" · ");
    const description = document.createElement("p");
    description.className = "study-task-description";
    description.textContent = activity.description;
    copy.append(title, metadata, description);

    const category = document.createElement("span");
    category.className = "class-tag";
    category.textContent = categoryLabel(activity.category);

    item.append(checkbox, checkmark, copy, category);
    taskList.append(item);
  });

  updateCounts();
  emptyState.hidden = activities.length > 0 || loadFailed;
  noResults.hidden = activities.length === 0 || visibleActivities.length > 0 || loadFailed;
  if (!currentClassName) {
    emptyHeading.textContent = "Add your class to your profile";
    emptyDescription.textContent = activeSubject === "all"
      ? "Your study activities are matched to the class saved on your My profile page."
      : `Your ${subjectLabel(activeSubject)} activities are matched to the class saved on your My profile page.`;
  } else {
    emptyHeading.textContent = "No activities yet";
    const subjectDescription = activeSubject === "all"
      ? "study activities"
      : `${subjectLabel(activeSubject)} study activities`;
    emptyDescription.textContent = `There are no ${subjectDescription} published for ${currentClassName} yet.`;
  }
  noResults.textContent = activeSubject !== "all" && activeFilter === "all" && !search && currentClassName
    ? `No ${subjectLabel(activeSubject)} papers or activities are available for ${currentClassName}.`
    : "No tasks match this view. Try another filter or search.";

  const messages = [];
  if (loadFailed) {
    messages.push("Couldn't load class activities or completion status. Check your connection and Firestore rules.");
  }
  if (adminCheckFailed) {
    messages.push("Admin access couldn't be checked. Publish the current Firestore rules.");
  }
  loadStatus.textContent = messages.join(" ");
  syncDailyTestWithCompletedActivity();
  renderPhysicsQuiz();
  renderChemistryQuiz();
  renderMathematicsQuiz();
}


async function updateCompletion(activity, checkbox) {
  const completed = checkbox.checked;
  const todayKey = getTodayKey();

  checkbox.disabled = true;

  try {
    await setDoc(
      doc(db, "users", currentUser.uid, "taskCompletions", activity.id),
      {
        taskId: activity.id,
        date: todayKey,
        completed,
        completedAt: completed ? serverTimestamp() : null,
        updatedAt: serverTimestamp(),
      }
    );

    activity.completed = completed;
    renderTasks();

    showToast(
      completed
        ? "Today's task marked complete."
        : "Today's task marked to do."
    );
  } catch (error) {
    console.error("Could not update task completion:", error);
    checkbox.checked = !completed;
    checkbox.disabled = false;

    showToast("Couldn't update completion. Check Firestore rules.");
  }
}


async function publishActivity(event) {
  event.preventDefault();
  if (!currentUser) return;
  const values = new FormData(uploadForm);
  const className = String(values.get("className") || "").trim();
  const title = String(values.get("title") || "").trim();
  const subject = String(values.get("subject") || "");
  const description = String(values.get("description") || "").trim();
  const category = String(values.get("category") || "");
  const durationMinutes = Number(values.get("durationMinutes"));
  const dueDate = String(values.get("dueDate") || "");
  if (!className || !title || !subject || !description) {
    setFormStatus("Add a class, activity title, subject, and instructions before publishing.", true);
    return;
  }
  if (!["physics", "chemistry", "mathematics"].includes(subject)
    || !["questions", "study-hours", "paper-solving", "practice", "other"].includes(category)
    || !Number.isInteger(durationMinutes)
    || durationMinutes < 0
    || durationMinutes > 720) {
    setFormStatus("Check the activity type and study time, then try again.", true);
    return;
  }

  publishButton.disabled = true;
  setFormStatus("Publishing activity…");
  try {
    const activity = {
      className,
      title,
      subject,
      description,
      category,
      durationMinutes,
      dueDate,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    const savedActivity = await addDoc(collection(db, "studyTasks"), activity);
    if (className === currentClassName) {
      activities.unshift({ ...activity, id: savedActivity.id, createdAt: { seconds: Date.now() / 1000 } });
      renderTasks();
    }
    uploadForm.reset();
    setFormStatus(`Published for ${className}.`);
  } catch (error) {
    console.error("Could not publish class activity:", error);
    setFormStatus("Couldn't publish. Confirm this account has admin access and Firestore rules are published.", true);
  } finally {
    publishButton.disabled = false;
  }
}

async function loadActivities() {
  loadFailed = profileLoadFailed;
  activities = [];

  if (!currentClassName || profileLoadFailed) {
    renderTasks();
    return;
  }

  try {
    const todayKey = getTodayKey();
    const todayPrefix = `${todayKey}_`;

    const [activitySnapshot, completionSnapshot] = await Promise.all([
      getDocs(
        query(
          collection(db, "studyTasks"),
          where("className", "==", currentClassName)
        )
      ),
      getDocs(userCollection("taskCompletions")),
    ]);

    const completions = new Map(
      completionSnapshot.docs
        .filter((record) =>
          record.id.startsWith(todayPrefix) || record.data().date === todayKey
        )
        .map((record) => [
          record.data().taskId
            || (record.id.startsWith(todayPrefix)
              ? record.id.slice(todayPrefix.length)
              : record.id),
          record.data().completed === true,
        ])
    );

    activities = activitySnapshot.docs
      .map((record) => ({
        id: record.id,
        ...record.data(),
        completed: completions.get(record.id) || false,
      }))
      .filter((activity) =>
        String(activity.title || "").trim().toLocaleLowerCase()
        !== "physics practice task"
      );

  } catch (error) {
    loadFailed = true;
    console.error("Could not load class activities:", error);
  }

  renderTasks();
}

menuToggle.addEventListener("click", () => {
  const isOpen = sidebar.classList.toggle("open");
  menuToggle.setAttribute("aria-expanded", String(isOpen));
});

uploadForm.addEventListener("submit", publishActivity);
taskSearch.addEventListener("input", renderTasks);
subjectFilter.addEventListener("change", async () => {
  activeSubject = subjectFilter.value;

  if (
    isClassTwelve(currentClassName) &&
    ["physics", "chemistry", "mathematics"].includes(activeSubject)
  ) {
    await loadDailyTest(activeSubject);
    if (activeSubject !== subjectFilter.value) return;
    syncDailyTestWithCompletedActivity();
    if (!dailyTestRecord && !dailyTestLoadError) {
      await reserveDailyTest(activeSubject);
    }
  } else {
    await loadDailyTest("all");
  }

  renderTasks();
});
physicsQuizNext.addEventListener("click", async () => {
  if (physicsQuizAnswers[physicsQuizIndex] === null) return;

  if (physicsQuizIndex === physicsQuestions.length - 1) {
    physicsQuizNext.disabled = true;
    await showPhysicsQuizResults();
    physicsQuizNext.disabled = false;
    return;
  }

  physicsQuizIndex += 1;
  renderPhysicsQuiz();
});
physicsQuizRetake.addEventListener("click", resetPhysicsQuiz);
physicsQuizSubmit.addEventListener("click", async () => {
  const score = physicsQuestions.reduce(
    (total, question, index) =>
      total + Number(physicsQuizAnswers[index] === question.answer),
    0
  );
  await submitSubjectTask(
    "physics",
    score,
    physicsQuestions.length,
    createQuizReview(physicsQuestions, physicsQuizAnswers),
    physicsQuizSubmit,
    physicsQuizRetake,
    physicsQuizMessage
  );
});
chemistryQuizNext.addEventListener("click", async () => {
  if (chemistryQuizAnswers[chemistryQuizIndex] === null) return;

  if (chemistryQuizIndex === chemistryQuizQuestions.length - 1) {
    chemistryQuizNext.disabled = true;
    await showChemistryQuizResults();
    chemistryQuizNext.disabled = false;
    return;
  }

  chemistryQuizIndex += 1;
  renderChemistryQuiz();
});
chemistryQuizRetake.addEventListener("click", async () => {
  chemistryQuizRetake.disabled = true;
  await startAnotherChemistryQuiz();
  chemistryQuizRetake.disabled = false;
});
chemistryQuizSubmit.addEventListener("click", async () => {
  const score = chemistryQuizQuestions.reduce(
    (total, question, index) =>
      total + Number(chemistryQuizAnswers[index] === question.answer),
    0
  );
  await submitSubjectTask(
    "chemistry",
    score,
    chemistryQuizQuestions.length,
    createQuizReview(chemistryQuizQuestions, chemistryQuizAnswers),
    chemistryQuizSubmit,
    chemistryQuizRetake,
    chemistryQuizMessage
  );
});
mathematicsQuizNext.addEventListener("click", async () => {
  if (mathematicsQuizAnswers[mathematicsQuizIndex] === null) return;

  if (mathematicsQuizIndex === mathematicsQuizQuestions.length - 1) {
    mathematicsQuizNext.disabled = true;
    await showMathematicsQuizResults();
    mathematicsQuizNext.disabled = false;
    return;
  }

  mathematicsQuizIndex += 1;
  renderMathematicsQuiz();
});
mathematicsQuizRetake.addEventListener("click", async () => {
  mathematicsQuizRetake.disabled = true;
  await startAnotherMathematicsQuiz();
  mathematicsQuizRetake.disabled = false;
});
mathematicsQuizSubmit.addEventListener("click", async () => {
  const score = mathematicsQuizQuestions.reduce(
    (total, question, index) =>
      total + Number(mathematicsQuizAnswers[index] === question.answer),
    0
  );
  await submitSubjectTask(
    "mathematics",
    score,
    mathematicsQuizQuestions.length,
    createQuizReview(mathematicsQuizQuestions, mathematicsQuizAnswers),
    mathematicsQuizSubmit,
    mathematicsQuizRetake,
    mathematicsQuizMessage
  );
});
filterButtons.forEach((button) => {
  button.addEventListener("click", () => {
    activeFilter = button.dataset.taskFilter;
    filterButtons.forEach((filter) => {
      const isActive = filter === button;
      filter.classList.toggle("active", isActive);
      filter.setAttribute("aria-pressed", String(isActive));
    });
    renderTasks();
  });
});

onAuthStateChanged(auth, async (user) => {
  if (!user || !user.emailVerified) {
    if (user) {
      signOut(auth).catch((error) => {
        console.error("Could not sign out unverified account:", error.code);
      });
    }
    window.location.replace("index.html?mode=signin");
    return;
  }

  currentUser = user;
  setUserIdentity(user);
  try {
    const profileSnapshot = await getDoc(doc(db, "users", user.uid));
    const profile = profileSnapshot.exists() ? profileSnapshot.data() : {};
    currentClassName = typeof profile.className === "string" ? profile.className.trim() : "";
    classLabel.textContent = currentClassName
      ? `Showing activities for ${currentClassName}`
      : "Your profile class is needed to match activities.";
  } catch (error) {
    profileLoadFailed = true;
    console.error("Could not load profile class:", error);
    currentClassName = "";
    classLabel.textContent = "Couldn't load your profile class.";
    loadFailed = true;
  }

  try {
    const adminSnapshot = await getDoc(doc(db, "admins", user.uid));
    if (adminSnapshot.exists()) {
      uploadCard.hidden = false;
      taskLayout.classList.add("admin-mode");
      publishButton.disabled = false;
    }
  } catch (error) {
    adminCheckFailed = true;
    console.error("Could not check admin access:", error);
  }
  await loadChemistryQuizProgress();
  await loadMathematicsQuizProgress();
  await loadActivities();
});

logoutButton.addEventListener("click", async () => {
  logoutButton.disabled = true;
  try {
    await signOut(auth);
    window.location.replace("index.html");
  } catch (error) {
    console.error("Could not sign out:", error);
    showToast("Couldn't sign out. Please try again.");
    logoutButton.disabled = false;
  }
});
