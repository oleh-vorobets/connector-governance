IMAGE ?= golang:1-alpine
RACE_IMAGE ?= golang:1
VERSION ?= 0.1.0
PKG ?= ./...
PLATFORMS := windows/amd64 windows/arm64 darwin/arm64 darwin/amd64 linux/amd64 linux/arm64

DOCKER = docker run --rm --network none -v "$(CURDIR)":/src -w /src \
	-v connector-agent-build:/root/.cache/go-build -v connector-agent-mod:/go/pkg/mod

.PHONY: check fmt fmt-check vet test race build

check: fmt-check vet test

fmt:
	$(DOCKER) $(IMAGE) gofmt -w .

fmt-check:
	$(DOCKER) $(IMAGE) sh -c 'files=$$(gofmt -l .); test -z "$$files" || { echo "$$files"; exit 1; }'

vet:
	$(DOCKER) $(IMAGE) sh -c 'for os in linux darwin windows; do GOOS=$$os go vet ./... || exit 1; done'

test:
	$(DOCKER) $(IMAGE) go test $(ARGS) $(PKG)

race:
	$(DOCKER) $(RACE_IMAGE) go test -race $(ARGS) $(PKG)

build:
	$(DOCKER) -e CGO_ENABLED=0 $(IMAGE) sh -c 'for target in $(PLATFORMS); do \
		os=$${target%/*}; arch=$${target#*/}; suffix=; test $$os = windows && suffix=.exe; \
		GOOS=$$os GOARCH=$$arch go build -trimpath -ldflags "-s -w -X main.version=$(VERSION)" \
			-o dist/$$os-$$arch/connector-agent$$suffix . || exit 1; \
	done'
