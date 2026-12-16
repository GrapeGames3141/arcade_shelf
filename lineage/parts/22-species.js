// ===== species: the tree of life (Paleozoic to Triassic here, the rest in 31-species2.js) =====
// id|name|form|diet|habitat|ideal C|tolerance C|size|speed|attack|defense|ancestors|era (mya, start-end)|speciation cost|flags
// diet H plants, C meat, O both, I insects. flags: T1 T2 T3 starter in a scenario, S sapient, s needed before a sapient, F flies, X rides out extinctions, m:name milestone
const SPDATA_A=`
acanthostega|Acanthostega|amph|C|swamp|34|9|2|2|2|2||370-325|0|T1
ichthyostega|Ichthyostega|amph|C|shore|32|9|3|2|3|2||370-320|0|T1
pederpes|Pederpes|amph|I|swamp|33|9|2|3|2|2||365-320|0|T1
crassigyrinus|Crassigyrinus|eel|C|swamp|33|8|3|2|4|2||365-300|0|T1
greererpeton|Greererpeton|eel|I|swamp|32|9|2|2|2|3||365-315|0|T1
eucritta|Eucritta|amph|O|forest|31|9|2|3|2|2||365-320|0|T1
eryops|Eryops|bigamph|C|swamp|33|8|5|2|5|3|ichthyostega,pederpes|315-250|80|
diplocaulus|Diplocaulus|boom|I|swamp|31|9|3|3|2|3|ichthyostega,greererpeton|300-255|60|
seymouria|Seymouria|reptile|I|forest|31|9|3|3|3|3|pederpes,eucritta,ichthyostega,crassigyrinus|300-265|70|
westlothiana|Westlothiana|lizard|I|forest|32|9|1|5|2|2|acanthostega,ichthyostega,pederpes,crassigyrinus,eucritta|340-310|60|m:reptile
paleothyris|Paleothyris|lizard|I|plains|31|9|1|5|2|2|eucritta,greererpeton,ichthyostega,acanthostega,westlothiana|315-295|70|m:reptile
hylonomus|Hylonomus|lizard|I|forest|32|9|1|5|2|2|pederpes,seymouria,eucritta,acanthostega,greererpeton,westlothiana,ichthyostega|315-290|70|m:reptile
archaeothyris|Archaeothyris|lizard|I|forest|31|8|2|4|3|2|hylonomus,westlothiana,paleothyris|305-290|80|m:synapsid
petrolacosaurus|Petrolacosaurus|lizard|I|plains|30|8|2|6|3|2|hylonomus,westlothiana,paleothyris|305-295|80|
ophiacodon|Ophiacodon|reptile|C|swamp|30|8|4|3|5|4|archaeothyris,hylonomus,paleothyris|305-270|90|
edaphosaurus|Edaphosaurus|sail|H|forest|32|8|5|2|2|5|ophiacodon,archaeothyris,westlothiana|300-270|100|
dimetrodon|Dimetrodon|sail|C|plains|33|8|6|4|7|5|ophiacodon,archaeothyris,edaphosaurus|295-270|120|
moschops|Moschops|therap|H|plains|31|8|6|3|3|7|edaphosaurus,dimetrodon,ophiacodon|265-255|110|
gorgonops|Gorgonops|therap|C|plains|31|8|6|5|8|5|dimetrodon,moschops|265-250|130|
procolophon|Procolophon|lizard|O|desert|33|9|1|4|2|3|petrolacosaurus,hylonomus,paleothyris,seymouria,westlothiana|260-215|60|T2
lystrosaurus|Lystrosaurus|dicyn|H|any|29|14|3|3|3|5|moschops,gorgonops|255-240|90|X,T2
thrinaxodon|Thrinaxodon|cyn|I|any|28|12|2|5|3|3|gorgonops,lystrosaurus|252-247|110|X,T2
cynognathus|Cynognathus|cyn|C|plains|29|10|5|6|7|5|thrinaxodon,gorgonops|247-237|130|
diademodon|Diademodon|cyn|O|any|28|9|4|5|4|4|thrinaxodon,lystrosaurus,gorgonops|247-235|110|T2
proterosuchus|Proterosuchus|croc|C|shore|31|9|4|4|5|4|petrolacosaurus,procolophon|252-245|110|T2
erythrosuchus|Erythrosuchus|croc|C|plains|31|9|6|4|7|5|proterosuchus|247-237|130|
euparkeria|Euparkeria|lizard|C|plains|31|8|1|7|3|2|proterosuchus,procolophon,petrolacosaurus|248-243|90|T2
phytosaur|Phytosaur|croc|C|swamp|31|9|5|3|6|5|proterosuchus|235-200|110|
postosuchus|Postosuchus|croc|C|forest|30|9|6|5|7|6|erythrosuchus|228-200|140|
desmatosuchus|Desmatosuchus|anky|H|forest|30|9|5|3|4|7|euparkeria|228-201|110|
ichthyosaurus|Ichthyosaurus|marine|C|sea|24|10|4|8|6|4|petrolacosaurus|250-90|130|
plesiosaurus|Plesiosaurus|marine|C|sea|24|10|5|5|5|5|proterosuchus|200-66|150|
`;
