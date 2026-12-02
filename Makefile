.PHONY: install build test typecheck schema ci clean

install:
	npm install

build:
	npm run build

test:
	npm test

typecheck:
	npm run typecheck

schema:
	npm run schema

ci:
	npm run ci

clean:
	rm -rf dist coverage
