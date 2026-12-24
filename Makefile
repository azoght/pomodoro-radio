PYTHON ?= python3
NODE ?= node
PORT ?= 8765

.DEFAULT_GOAL := help

.PHONY: help lint fmt test test-unit test-integration build ci clean install dev check

help: ## Print available targets
	@grep -E '^[a-zA-Z_-]+:.*?## ' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*?## "}; {printf "  %-18s %s\n", $$1, $$2}'

install: ## No dependencies to install (static site)
	@echo "install: nothing to install (static HTML/CSS/JS)"

dev: ## Start local dev server on http://127.0.0.1:8000
	$(PYTHON) -m http.server 8000 --bind 127.0.0.1

fmt: ## No formatter configured for this static site
	@echo "fmt: skipped (no formatter configured)"

lint: ## Syntax-check JavaScript
	$(NODE) --check app.js

build: ## Verify required static files present (no build step)
	@test -f index.html && test -f app.js && test -f styles.css && echo "build: ok (static site, no compilation)"

test: test-integration ## Run smoke test (serve site and fetch pages)

test-unit: ## Fast checks only: JavaScript syntax
	$(NODE) --check app.js
	@echo "test-unit: ok"

test-integration: ## Serve site locally and verify HTTP responses
	@$(PYTHON) -c "import threading,urllib.request; from http.server import HTTPServer,SimpleHTTPRequestHandler; SimpleHTTPRequestHandler.log_message=lambda *a,**k: None; s=HTTPServer(('127.0.0.1',$(PORT)),SimpleHTTPRequestHandler); threading.Thread(target=s.serve_forever,daemon=True).start(); html=urllib.request.urlopen('http://127.0.0.1:$(PORT)/').read().decode(); assert '<title>Pomodoro Radio</title>' in html, 'title missing'; urllib.request.urlopen('http://127.0.0.1:$(PORT)/app.js').read(); s.shutdown(); print('test-integration: ok')"

ci: fmt lint test build ## Full local CI: fmt, lint, test, build

check: ci ## Alias for ci

clean: ## Remove caches / generated artifacts (none normally present)
	@find . -name __pycache__ -type d -prune -exec rm -rf {} +
	@echo "clean: ok"
