#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
build="tests/build"
mkdir -p "$build"
# The compiler module works even in a Java runtime without a standalone javac binary.
java -m jdk.compiler/com.sun.tools.javac.Main -source 17 -target 17 -d "$build" \
    app/src/main/java/com/aurumfx/coursework/CurrencyMath.java tests/CurrencyMathSmoke.java
java -cp "$build" CurrencyMathSmoke
