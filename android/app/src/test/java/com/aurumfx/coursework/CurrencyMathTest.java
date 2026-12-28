package com.aurumfx.coursework;

import org.junit.Test;
import java.math.BigDecimal;
import static org.junit.Assert.*;

public class CurrencyMathTest {
    private static BigDecimal d(String x) { return new BigDecimal(x); }

    @Test public void acceptsRussianAndDotDecimal() {
        assertEquals(d("1250000.50"), CurrencyMath.parseAmount("1 250 000,50"));
        assertEquals(d("123.45"), CurrencyMath.parseAmount("123.45"));
        assertEquals(d("0.5"), CurrencyMath.parseAmount(",5"));
        assertNull(CurrencyMath.parseAmount(" "));
    }
    @Test public void rejectsInvalidInput() {
        for (String invalid : new String[]{"-1", "1.2.3", "1e9", "не сумма"}) {
            try { CurrencyMath.parseAmount(invalid); fail(invalid); }
            catch (IllegalArgumentException expected) { /* validation */ }
        }
    }
    @Test public void largeAmountsRemainExact() {
        assertEquals(d("100000000000000000000.00"),
            CurrencyMath.convert(d("1000000000000000000"), d("100"), d("1"), 2));
    }
    @Test public void crossRateAndReverse() {
        assertEquals(d("800000.00"),
            CurrencyMath.convert(d("1000000"), d("100"), d("125"), 2));
        assertEquals(d("1000000.00"),
            CurrencyMath.convert(d("800000"), d("125"), d("100"), 2));
    }
    @Test public void nominalAndRounding() {
        assertEquals(d("0.65"), CurrencyMath.perUnit("65,00", "100"));
        assertEquals(d("1.01"), CurrencyMath.convert(d("1.005"), d("1"), d("1"), 2));
        assertEquals(d("13"), CurrencyMath.convert(d("12.5"), d("1"), d("1"), 0));
        assertEquals(d("0.00"), CurrencyMath.convert(d("0"), d("12"), d("100"), 2));
    }
    @Test(expected = IllegalArgumentException.class)
    public void refusesZeroRate() { CurrencyMath.convert(d("10"), d("1"), d("0"), 2); }
}
