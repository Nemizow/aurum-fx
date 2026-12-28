package com.aurumfx.coursework

import android.content.Context
import android.util.Xml
import org.json.JSONObject
import org.xmlpull.v1.XmlPullParser
import java.io.IOException
import java.io.InputStream
import java.math.BigDecimal
import java.net.HttpURLConnection
import java.net.URL
import java.time.LocalDate
import java.time.format.DateTimeFormatter
import java.time.format.ResolverStyle
import java.util.Locale

data class Currency(val code: String, val name: String, val decimals: Int = 2) {
    val label: String get() = "$code · $name"
}

object Currencies {
    val all = listOf(
        Currency("RUB", "Российский рубль"),
        Currency("USD", "Доллар США"),
        Currency("EUR", "Евро"),
        Currency("CNY", "Китайский юань"),
        Currency("GBP", "Фунт стерлингов"),
        Currency("TRY", "Турецкая лира"),
        Currency("JPY", "Японская иена", 0),
        Currency("CHF", "Швейцарский франк"),
        Currency("AED", "Дирхам ОАЭ"),
        Currency("CAD", "Канадский доллар"),
        Currency("AUD", "Австралийский доллар"),
        Currency("SGD", "Сингапурский доллар"),
        Currency("HKD", "Гонконгский доллар"),
        Currency("INR", "Индийская рупия"),
        Currency("KRW", "Южнокорейская вона", 0),
        Currency("KZT", "Казахстанский тенге"),
        Currency("SEK", "Шведская крона"),
        Currency("NOK", "Норвежская крона"),
        Currency("SAR", "Саудовский риял"),
        Currency("THB", "Тайский бат")
    )
    private val byCode = all.associateBy { it.code }
    val codes = byCode.keys

    fun get(code: String): Currency = requireNotNull(byCode[code])
    fun valid(code: String?): Boolean = code != null && byCode.containsKey(code)
}

data class RatesSnapshot(
    val date: String,
    val rubPerUnit: Map<String, BigDecimal>,
    val official: Boolean
) {
    init {
        require(rubPerUnit.keys.containsAll(Currencies.codes)) { "Неполный набор валют" }
        require(rubPerUnit.values.all { it.signum() > 0 }) { "Некорректный курс" }
        require(rubPerUnit.getValue("RUB").compareTo(BigDecimal.ONE) == 0)
    }
}

class RatesRepository(context: Context) {
    private val prefs = context.applicationContext.getSharedPreferences("aurum_fx_rates", Context.MODE_PRIVATE)

    /**
     * Условные демонстрационные значения, НЕ фактические исторические котировки.
     * Для первого запуска без сети. Справочный курс каждой валюты дан в RUB за единицу.
     */
    fun demo(): RatesSnapshot = RatesSnapshot(
        date = "01.01.2025",
        official = false,
        rubPerUnit = mapOf(
            "RUB" to "1", "USD" to "100", "EUR" to "105", "CNY" to "14",
            "GBP" to "125", "TRY" to "3", "JPY" to "0.66", "CHF" to "112",
            "AED" to "27.23", "CAD" to "70", "AUD" to "64", "SGD" to "74",
            "HKD" to "12.8", "INR" to "1.17", "KRW" to "0.068", "KZT" to "0.195",
            "SEK" to "9.2", "NOK" to "8.9", "SAR" to "26.65", "THB" to "2.9"
        ).mapValues { BigDecimal(it.value) }
    )

    fun cachedOrDemo(): RatesSnapshot {
        return runCatching {
            val encoded = prefs.getString("snapshot", null) ?: return demo()
            val json = JSONObject(encoded)
            val date = validateDate(json.getString("date"))
            val values = json.getJSONObject("rates")
            val rates = Currencies.codes.associateWith { BigDecimal(values.getString(it)) }
            RatesSnapshot(date, rates, true)
        }.getOrElse { demo() }
    }

    /**
     * Синхронный запрос к официальному ежедневному XML API ЦБ (вызывается только
     * на рабочем потоке). При неполной/ошибочной выдаче старый кеш не перезаписывается.
     */
    @Throws(IOException::class)
    fun refresh(): RatesSnapshot {
        val connection = URL("https://www.cbr.ru/scripts/XML_daily.asp")
            .openConnection() as HttpURLConnection
        connection.requestMethod = "GET"
        connection.connectTimeout = 12_000
        connection.readTimeout = 12_000
        connection.instanceFollowRedirects = false
        connection.setRequestProperty("Accept", "application/xml, text/xml")
        try {
            if (connection.responseCode != HttpURLConnection.HTTP_OK) {
                throw IOException("Ошибка источника: HTTP ${connection.responseCode}")
            }
            val snapshot = connection.inputStream.use(::parseOfficial)
            save(snapshot)
            return snapshot
        } finally {
            connection.disconnect()
        }
    }

    private fun save(snapshot: RatesSnapshot) {
        require(snapshot.official)
        val rates = JSONObject()
        snapshot.rubPerUnit.forEach { (code, value) -> rates.put(code, value.toPlainString()) }
        val record = JSONObject().put("date", snapshot.date).put("rates", rates)
        prefs.edit().putString("snapshot", record.toString()).apply()
    }

    private fun parseOfficial(input: InputStream): RatesSnapshot {
        val parser = Xml.newPullParser()
        parser.setFeature(XmlPullParser.FEATURE_PROCESS_DOCDECL, false)
        parser.setInput(input, null) // учитывает заявленную в XML кодировку
        val rates = linkedMapOf("RUB" to BigDecimal.ONE)
        var date: String? = null
        var readingValute = false
        var code = ""
        var nominal = ""
        var value = ""
        var event = parser.eventType
        while (event != XmlPullParser.END_DOCUMENT) {
            when (event) {
                XmlPullParser.START_TAG -> when (parser.name) {
                    "ValCurs" -> date = parser.getAttributeValue(null, "Date")
                    "Valute" -> {
                        readingValute = true
                        code = ""
                        nominal = ""
                        value = ""
                    }
                    "CharCode" -> if (readingValute) code = parser.nextText().trim()
                    "Nominal" -> if (readingValute) nominal = parser.nextText().trim()
                    "Value" -> if (readingValute) value = parser.nextText().trim()
                }
                XmlPullParser.END_TAG -> if (parser.name == "Valute") {
                    if (code in Currencies.codes && code != "RUB") {
                        rates[code] = CurrencyMath.perUnit(value, nominal)
                    }
                    readingValute = false
                }
            }
            event = parser.next()
        }
        return RatesSnapshot(validateDate(requireNotNull(date)), rates, true)
    }

    private fun validateDate(raw: String): String {
        val format = DateTimeFormatter.ofPattern("dd.MM.uuuu", Locale.ROOT)
            .withResolverStyle(ResolverStyle.STRICT)
        LocalDate.parse(raw, format)
        return raw
    }
}
