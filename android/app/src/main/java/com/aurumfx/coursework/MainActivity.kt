package com.aurumfx.coursework

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.os.Bundle
import android.text.Editable
import android.text.TextWatcher
import android.widget.ArrayAdapter
import android.widget.Toast
import androidx.appcompat.app.AppCompatActivity
import com.aurumfx.coursework.databinding.ActivityMainBinding
import com.google.android.material.textfield.MaterialAutoCompleteTextView
import java.math.BigDecimal
import java.text.NumberFormat
import java.util.Locale
import java.util.concurrent.Executors

class MainActivity : AppCompatActivity() {
    private lateinit var binding: ActivityMainBinding
    private lateinit var repository: RatesRepository
    private lateinit var snapshot: RatesSnapshot
    private var from = "USD"
    private var to = "RUB"
    private var lastResult: BigDecimal? = null
    private var rateLoading = false
    private var sourceFetchedNow = false
    private val executor = Executors.newSingleThreadExecutor()

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        binding = ActivityMainBinding.inflate(layoutInflater)
        setContentView(binding.root)
        repository = RatesRepository(this)
        snapshot = repository.cachedOrDemo()

        from = savedInstanceState?.getString("from")?.takeIf(Currencies::valid) ?: "USD"
        to = savedInstanceState?.getString("to")?.takeIf(Currencies::valid) ?: "RUB"

        setupDropdown(binding.fromCurrency, from) { from = it; calculate() }
        setupDropdown(binding.toCurrency, to) { to = it; calculate() }
        binding.amountInput.setText(savedInstanceState?.getString("amount") ?: "1000000")
        binding.amountInput.addTextChangedListener(object : TextWatcher {
            override fun beforeTextChanged(s: CharSequence?, start: Int, count: Int, after: Int) = Unit
            override fun onTextChanged(s: CharSequence?, start: Int, before: Int, count: Int) = Unit
            override fun afterTextChanged(s: Editable?) { calculate() }
        })
        binding.swapButton.setOnClickListener {
            val previous = from
            from = to
            to = previous
            binding.fromCurrency.setText(Currencies.get(from).label, false)
            binding.toCurrency.setText(Currencies.get(to).label, false)
            calculate()
        }
        binding.presetThousand.setOnClickListener { preset("1000") }
        binding.presetHundred.setOnClickListener { preset("100000") }
        binding.presetMillion.setOnClickListener { preset("1000000") }
        binding.aboutButton.setOnClickListener {
            startActivity(Intent(this, AboutActivity::class.java))
        }
        binding.copyButton.setOnClickListener {
            lastResult?.let {
                val manager = getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
                manager.setPrimaryClip(ClipData.newPlainText("Aurum FX", "${it.toPlainString()} $to"))
                Toast.makeText(this, "Результат скопирован", Toast.LENGTH_SHORT).show()
            }
        }
        binding.refreshButton.setOnClickListener { refreshRates() }
        showStatus()
        calculate()
        // Не выполняем скрытый сетевой запрос при запуске. Пользователь сам
        // обновляет курс; условный и сохранённый наборы всегда маркируются.
    }

    private fun setupDropdown(view: MaterialAutoCompleteTextView, selection: String, onSelected: (String) -> Unit) {
        val labels = Currencies.all.map { it.label }
        view.setAdapter(ArrayAdapter(this, R.layout.dropdown_item, labels))
        view.setText(Currencies.get(selection).label, false)
        view.keyListener = null
        view.setOnClickListener { view.showDropDown() }
        view.setOnItemClickListener { parent, _, position, _ ->
            val selected = parent.getItemAtPosition(position).toString()
            Currencies.all.firstOrNull { it.label == selected }?.let {
                onSelected(it.code)
            }
        }
    }

    private fun preset(value: String) {
        binding.amountInput.setText(value)
        binding.amountInput.setSelection(value.length)
    }

    private fun calculate() {
        val fromRub = snapshot.rubPerUnit.getValue(from)
        val toRub = snapshot.rubPerUnit.getValue(to)
        val forward = CurrencyMath.convert(BigDecimal.ONE, fromRub, toRub, 12)
        val reverse = CurrencyMath.convert(BigDecimal.ONE, toRub, fromRub, 12)
        binding.rateText.text = "1 $from ≈ ${formatRate(forward)} $to"
        binding.inverseRateText.text = "1 $to ≈ ${formatRate(reverse)} $from"
        binding.resultCode.text = Currencies.get(to).label

        val amount = try {
            CurrencyMath.parseAmount(binding.amountInput.text?.toString().orEmpty())
        } catch (_: IllegalArgumentException) {
            binding.amountLayout.error = "Введите сумму цифрами, например 1000000,50"
            showNoResult()
            return
        }
        binding.amountLayout.error = null
        if (amount == null) {
            showNoResult()
            return
        }
        val decimals = Currencies.get(to).decimals
        val result = CurrencyMath.convert(amount, fromRub, toRub, decimals)
        lastResult = result
        // NumberFormat overload for Number receives BigDecimal directly (without Double conversion).
        val formatted = NumberFormat.getNumberInstance(Locale("ru", "RU")).apply {
            minimumFractionDigits = decimals
            maximumFractionDigits = decimals
            isGroupingUsed = true
        }.format(result)
        binding.resultAmount.text = formatted
        binding.copyButton.isEnabled = true
    }

    private fun showNoResult() {
        lastResult = null
        binding.resultAmount.text = "—"
        binding.copyButton.isEnabled = false
    }

    private fun formatRate(value: BigDecimal): String =
        NumberFormat.getNumberInstance(Locale("ru", "RU")).apply {
            minimumFractionDigits = 0
            maximumFractionDigits = 10
            isGroupingUsed = true
        }.format(value)

    private fun refreshRates() {
        if (rateLoading) return
        rateLoading = true
        binding.refreshButton.isEnabled = false
        binding.refreshButton.text = "Запрашиваем курсы…"
        showStatus("Идёт запрос к Банку России; пока используется показанный набор.")
        executor.execute {
            val result = runCatching { repository.refresh() }
            runOnUiThread {
                if (isFinishing || isDestroyed) return@runOnUiThread
                rateLoading = false
                binding.refreshButton.isEnabled = true
                binding.refreshButton.setText(R.string.refresh_rates)
                result.onSuccess {
                    snapshot = it
                    sourceFetchedNow = true
                    showStatus("Полный набор из ${Currencies.all.size} валют обновлён.")
                    calculate()
                }.onFailure {
                    sourceFetchedNow = false
                    showStatus("Не удалось обновить курс. Оставлены прежние значения.")
                }
            }
        }
    }

    private fun showStatus(extra: String? = null) {
        val description = when {
            !snapshot.official -> "ДЕМО · условные значения на ${snapshot.date}"
            sourceFetchedNow -> "Банк России · на ${snapshot.date}"
            else -> "ОФЛАЙН · курсы Банка России на ${snapshot.date}"
        }
        binding.rateStatus.text = description
        val hint = if (snapshot.official)
            "${Currencies.all.size} валют · ежедневные официальные курсы, не котировки сделки."
        else
            "${Currencies.all.size} валют · учебные значения, не исторические и не текущие котировки. Нажмите «Обновить курсы» для официальных данных."
        binding.rateDetails.text = listOfNotNull(hint, extra).joinToString("\n")
    }

    override fun onSaveInstanceState(outState: Bundle) {
        outState.putString("from", from)
        outState.putString("to", to)
        outState.putString("amount", binding.amountInput.text?.toString().orEmpty())
        super.onSaveInstanceState(outState)
    }

    override fun onDestroy() {
        executor.shutdownNow()
        super.onDestroy()
    }
}
