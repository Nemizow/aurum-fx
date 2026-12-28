import com.aurumfx.coursework.CurrencyMath;
import java.math.BigDecimal;

public final class CurrencyMathSmoke {
    private static int passed;
    private static BigDecimal d(String x) { return new BigDecimal(x); }

    private static void equal(Object expected, Object result) {
        if (!java.util.Objects.equals(expected, result)) {
            throw new AssertionError("Expected " + expected + ", got " + result);
        }
        passed++;
    }

    private static void invalid(Runnable r) {
        try {
            r.run();
            throw new AssertionError("Invalid input accepted");
        } catch (IllegalArgumentException correct) { passed++; }
    }

    public static void main(String[] args) {
        equal(d("1250000.50"), CurrencyMath.parseAmount("1 250 000,50"));
        equal(d("1250000.50"), CurrencyMath.parseAmount("1\u202f250\u00a0000,50"));
        equal(d("123.45"), CurrencyMath.parseAmount("123.45"));
        equal(d("0.5"), CurrencyMath.parseAmount(",5"));
        equal(d("1"), CurrencyMath.parseAmount("1,"));
        equal(null, CurrencyMath.parseAmount(""));
        equal(d("100000000000000000000.00"),
            CurrencyMath.convert(d("1000000000000000000"), d("100"), d("1"), 2));
        equal(d("800000.00"),
            CurrencyMath.convert(d("1000000"), d("100"), d("125"), 2));
        equal(d("1000000.00"),
            CurrencyMath.convert(d("800000"), d("125"), d("100"), 2));
        equal(d("0.65"), CurrencyMath.perUnit("65,00", "100"));
        equal(d("1.01"), CurrencyMath.convert(d("1.005"), d("1"), d("1"), 2));
        equal(d("13"), CurrencyMath.convert(d("12.5"), d("1"), d("1"), 0));
        equal(d("0.00"), CurrencyMath.convert(d("0"), d("12"), d("100"), 2));
        invalid(() -> CurrencyMath.parseAmount("-1"));
        invalid(() -> CurrencyMath.parseAmount("1.2.3"));
        invalid(() -> CurrencyMath.parseAmount("1e9"));
        invalid(() -> CurrencyMath.convert(d("10"), d("1"), d("0"), 2));
        invalid(() -> CurrencyMath.perUnit("50", "0"));
        System.out.println("CurrencyMath: " + passed + " checks passed");
    }
}
