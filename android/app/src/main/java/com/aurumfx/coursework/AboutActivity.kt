package com.aurumfx.coursework

import android.content.Context
import android.os.Bundle
import android.widget.Toast
import androidx.appcompat.app.AppCompatActivity
import com.aurumfx.coursework.databinding.ActivityAboutBinding

class AboutActivity : AppCompatActivity() {
    private lateinit var binding: ActivityAboutBinding

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        binding = ActivityAboutBinding.inflate(layoutInflater)
        setContentView(binding.root)
        val preferences = getSharedPreferences("aurum_fx_author", Context.MODE_PRIVATE)
        binding.authorInput.setText(preferences.getString("author", getString(R.string.default_authors)))
        binding.groupInput.setText(preferences.getString("group", getString(R.string.default_group)))
        binding.institutionInput.setText(preferences.getString("institution", ""))
        binding.backButton.setOnClickListener { finish() }
        binding.saveButton.setOnClickListener {
            preferences.edit()
                .putString("author", binding.authorInput.text.toString().trim())
                .putString("group", binding.groupInput.text.toString().trim())
                .putString("institution", binding.institutionInput.text.toString().trim())
                .apply()
            Toast.makeText(this, R.string.author_saved, Toast.LENGTH_SHORT).show()
        }
    }
}
