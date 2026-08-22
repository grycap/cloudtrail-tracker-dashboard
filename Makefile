SHELL := /bin/sh

ENV_FILE ?= .env

ifeq ($(wildcard $(ENV_FILE)),)
$(error $(ENV_FILE) was not found. Create it from .env.example)
endif

include $(ENV_FILE)

DIST_DIR ?= dist
CLOUDFRONT_PATHS ?= /*

.PHONY: help dev check-deploy-config build sync invalidate deploy

help:
	@echo "Available targets:"
	@echo "  dev         Start the local development server"
	@echo "  build       Build the application for production"
	@echo "  sync        Synchronize $(DIST_DIR)/ with the S3 bucket"
	@echo "  invalidate  Invalidate the CloudFront cache"
	@echo "  deploy      Build, synchronize, and invalidate the cache"

dev:
	yarn dev

check-deploy-config:
	@test -n "$(AWS_PROFILE)" || (echo "AWS_PROFILE is missing from $(ENV_FILE)" >&2; exit 1)
	@test -n "$(S3_BUCKET)" || (echo "S3_BUCKET is missing from $(ENV_FILE)" >&2; exit 1)
	@test -n "$(CLOUDFRONT_DISTRIBUTION_ID)" || (echo "CLOUDFRONT_DISTRIBUTION_ID is missing from $(ENV_FILE)" >&2; exit 1)
	@command -v aws >/dev/null 2>&1 || (echo "The aws command was not found" >&2; exit 1)

build:
	yarn build:ci

sync: check-deploy-config
	@test -d "$(DIST_DIR)" || (echo "$(DIST_DIR)/ does not exist; run 'make build' first" >&2; exit 1)
	aws s3 --profile "$(AWS_PROFILE)" sync "$(DIST_DIR)/" "s3://$(S3_BUCKET)/" --delete

invalidate: check-deploy-config
	aws cloudfront --profile "$(AWS_PROFILE)" create-invalidation \
		--distribution-id "$(CLOUDFRONT_DISTRIBUTION_ID)" \
		--paths "$(CLOUDFRONT_PATHS)"

deploy: build sync invalidate
