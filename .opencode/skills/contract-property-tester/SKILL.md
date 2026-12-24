# contract-property-tester
Use for every logic change in v7. Write Rattle-style requires/ensures/
invariant contracts next to the code (docs/121) and property-based tests
with seeded RNG, shrinking, and committed regression corpus. A contract that
cannot fail a test is decoration; rewrite it until it can.
