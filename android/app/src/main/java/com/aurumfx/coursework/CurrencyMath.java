package com.aurumfx.coursework;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.Objects;

/**
 * Независимое от Android ядро расчёта. Все числовые операции выполняются
 * десятичной арифметикой BigDecimal; никаких float/double и курсов "на глаз".
 */
public final class CurrencyMath {
    private CurrencyMath() {}

    /** null означает пустое поле; неверная запись вызывает исключение. */
    public static BigDecimal parseAmount(String input) {
        Objects.requireNonNull(input, "input");
        String compact = input.replaceAll("[\\s\\u00A0\\u202F]", "");
        if (compact.isEmpty()) return null;
        if (compact.length() > 64 ||
                !compact.matches("(?:[0-9]+(?:[.,][0-9]*)?|[.,][0-9]+)")) {
            throw new IllegalArgumentException("Введите сумму цифрами, например 1000000,50");
        }
        BigDecimal value = new BigDecimal(compact.replace(',', '.'));
        if (value.signum() < 0) throw new IllegalArgumentException("Сумма должна быть неотрицательной");
        return value;
    }

    /** Каждый курс — количество рублей за ОДНУ единицу валюты. */
    public static BigDecimal perUnit(String valueForNominal, String nominal) {
        BigDecimal value = new BigDecimal(valueForNominal.replace(',', '.').trim());
        BigDecimal units = new BigDecimal(nominal.trim());
        requirePositive(value);
        requirePositive(units);
        return value.divide(units, 24, RoundingMode.HALF_UP).stripTrailingZeros();
    }

    /** Сумма из A в B = сумма * RUB за A / RUB за B. Округление только на выходе. */
    public static BigDecimal convert(BigDecimal amount, BigDecimal fromRub,
                                     BigDecimal toRub, int fractionDigits) {
        Objects.requireNonNull(amount, "amount");
        if (amount.signum() < 0 || fractionDigits < 0 || fractionDigits > 24) {
            throw new IllegalArgumentException("Недопустимая сумма или точность");
        }
        requirePositive(fromRub);
        requirePositive(toRub);
        return amount.multiply(fromRub).divide(toRub, fractionDigits, RoundingMode.HALF_UP);
    }

    private static void requirePositive(BigDecimal rate) {
        Objects.requireNonNull(rate, "rate");
        if (rate.signum() <= 0) throw new IllegalArgumentException("Курс и номинал должны быть положительными");
    }
}
