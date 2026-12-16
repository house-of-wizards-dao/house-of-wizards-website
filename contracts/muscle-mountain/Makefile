BULLOAK ?= $(if $(wildcard .tools/bin/bulloak),.tools/bin/bulloak,bulloak)
FUZZ_SEED ?= 0x0000000000000000000000000000000000000000000000000000000000004d4d
FUZZ_PATHS = test/Fuzz.t.sol

.PHONY: deps check trees test fork coverage fuzz fuzz-deep
deps:
	python3 scripts/install-deps.py

trees:
	$(BULLOAK) check -m 'test/unit/*.tree'

test:
	forge test --no-match-path 'test/fork/*'

check: trees
	forge fmt --check
	forge test --no-match-path 'test/fork/*'

fuzz:
	forge test --match-path '$(FUZZ_PATHS)' --fuzz-seed $(FUZZ_SEED) -vv

fuzz-deep:
	FOUNDRY_PROFILE=deep forge test --match-path '$(FUZZ_PATHS)' --fuzz-seed $(FUZZ_SEED) -vv

fork:
	forge test --match-path 'test/fork/*' -vvv

coverage:
	forge coverage --no-match-path 'test/fork/*' --report summary
