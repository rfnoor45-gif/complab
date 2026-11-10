#!/usr/bin/env bash
# test-only: pgvector is not installable in the local test Postgres -> vector(n) becomes float8[] and vector indexes are dropped
sed -e '/extension if not exists vector/d' -e 's/vector([0-9]*)/float8[]/g' "$1" | grep -vi "ivfflat\|hnsw\|vector_"
