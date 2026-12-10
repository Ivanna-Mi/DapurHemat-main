package com.dapurhemat.ui.screens

import androidx.annotation.DrawableRes
import com.dapurhemat.R

@DrawableRes
fun resolveRecipeDrawableRes(title: String): Int {
    val lower = title.lowercase()
    return when {
        lower.contains("ikan") || lower.contains("lele") || lower.contains("tongkol") ->
            R.drawable.recipe_ikan_bakar
        lower.contains("soto") || lower.contains("rawon") || lower.contains("garang asem") ->
            R.drawable.recipe_soto_ayam
        lower.contains("mie") || lower.contains("bihun") ->
            R.drawable.recipe_mie_goreng
        lower.contains("capcay") || lower.contains("buncis") || lower.contains("kangkung") ||
            lower.contains("sayur asem") || lower.contains("pecel") || lower.contains("lodeh") ||
            lower.contains("tauge") ->
            R.drawable.recipe_capcay_sayur
        lower.contains("suwir") || lower.contains("kemangi") || lower.contains("semur") ||
            lower.contains("teriyaki") || lower.contains("ungkep") || lower.contains("panggang madu") && lower.contains("ayam") ->
            R.drawable.recipe_ayam_suwir
        lower.contains("pisang") ->
            R.drawable.recipe_pisang_panggang
        lower.contains("orak") ->
            R.drawable.recipe_orak_arik_bayam
        lower.contains("nasi") || lower.contains("liwet") || lower.contains("uduk") ->
            R.drawable.recipe_nasi_goreng
        lower.contains("sambal") || lower.contains("balado") || lower.contains("ceplok") ->
            R.drawable.recipe_sambal_telur
        lower.contains("orek") || lower.contains("tempe") || lower.contains("bacem") ->
            R.drawable.recipe_orek_tempe
        lower.contains("tahu") || lower.contains("pepes") || lower.contains("rolade") ->
            R.drawable.recipe_tahu_kukus
        lower.contains("ayam") ->
            R.drawable.recipe_ayam_kecap
        lower.contains("dadar") || lower.contains("fuyunghai") || lower.contains("telur") ->
            R.drawable.recipe_telur_dadar
        lower.contains("sup") || lower.contains("bakso") || lower.contains("shabu") || lower.contains("perkedel") ->
            R.drawable.recipe_sup_sayur
        lower.contains("bayam") || lower.contains("jamur") ->
            R.drawable.recipe_tumis_bayam
        else ->
            R.drawable.recipe_tumis_bayam
    }
}
