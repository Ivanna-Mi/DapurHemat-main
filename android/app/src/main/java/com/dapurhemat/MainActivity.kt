package com.dapurhemat

import android.Manifest
import android.content.pm.PackageManager
import android.os.Build
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.DocumentScanner
import androidx.compose.material.icons.filled.Home
import androidx.compose.material.icons.filled.Kitchen
import androidx.compose.material.icons.filled.Person
import androidx.compose.material.icons.filled.ReceiptLong
import androidx.compose.material3.Icon
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.core.content.ContextCompat
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import com.dapurhemat.ui.DapurHematViewModel
import com.dapurhemat.ui.screens.BerandaScreen
import com.dapurhemat.ui.screens.DapurScreen
import com.dapurhemat.ui.screens.DetailResepScreen
import com.dapurhemat.ui.screens.HasilScanScreen
import com.dapurhemat.ui.screens.OnboardingScreen
import com.dapurhemat.ui.screens.ProfilScreen
import com.dapurhemat.ui.screens.RekomendasiResepScreen
import com.dapurhemat.ui.screens.RiwayatScreen
import com.dapurhemat.ui.screens.ScanStrukScreen
import com.dapurhemat.ui.theme.DapurHematTheme
import com.dapurhemat.ui.theme.HijauGelap
import com.dapurhemat.ui.theme.KremHangat
import com.dapurhemat.ui.theme.OnOranyeTomat
import com.dapurhemat.ui.theme.OranyeTomat
import com.dapurhemat.ui.theme.Putih

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val initialTab = intent?.getStringExtra("open_tab")
        setContent {
            DapurHematTheme {
                DapurHematApp(initialTab = initialTab)
            }
        }
    }
}

@Composable
fun DapurHematApp(
    initialTab: String? = null,
    vm: DapurHematViewModel = viewModel()
) {
    val context = LocalContext.current
    val navController = rememberNavController()
    val navBackStackEntry by navController.currentBackStackEntryAsState()
    val currentRoute = navBackStackEntry?.destination?.route ?: "onboarding"

    val notificationPermissionLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.RequestPermission()
    ) { granted ->
        if (granted && vm.profile.expiryReminder) {
            vm.toggleExpiryReminder(true)
        }
    }

    LaunchedEffect(initialTab) {
        if (initialTab == "dapur") {
            navController.navigate("dapur") {
                popUpTo("onboarding") { inclusive = true }
                launchSingleTop = true
            }
        }
    }

    LaunchedEffect(currentRoute, vm.profile.expiryReminder) {
        if (currentRoute == "beranda" && vm.profile.expiryReminder && Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            val status = ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS)
            if (status != PackageManager.PERMISSION_GRANTED) {
                notificationPermissionLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
            }
        }
    }

    val showBottomBar = currentRoute in listOf("beranda", "dapur", "riwayat", "profil")

    Scaffold(
        containerColor = KremHangat,
        bottomBar = {
            if (showBottomBar) {
                NavigationBar(containerColor = Putih) {
                    NavigationBarItem(
                        selected = currentRoute == "beranda",
                        onClick = { navController.navigate("beranda") { launchSingleTop = true } },
                        icon = { Icon(Icons.Default.Home, contentDescription = null) },
                        label = { Text("Beranda") }
                    )
                    NavigationBarItem(
                        selected = currentRoute == "dapur",
                        onClick = { navController.navigate("dapur") { launchSingleTop = true } },
                        icon = { Icon(Icons.Default.Kitchen, contentDescription = null) },
                        label = { Text("Dapur") }
                    )
                    // Prominent center Scan Struk button right between Dapur and Riwayat
                    NavigationBarItem(
                        selected = false,
                        onClick = { navController.navigate("scan") { launchSingleTop = true } },
                        icon = {
                            Box(
                                modifier = Modifier
                                    .size(44.dp)
                                    .clip(CircleShape)
                                    .background(OranyeTomat),
                                contentAlignment = Alignment.Center
                            ) {
                                Icon(
                                    Icons.Default.DocumentScanner,
                                    contentDescription = "Scan Struk",
                                    tint = OnOranyeTomat
                                )
                            }
                        },
                        label = {
                            Text(
                                "Scan",
                                color = HijauGelap,
                                fontWeight = FontWeight.Bold
                            )
                        }
                    )
                    NavigationBarItem(
                        selected = currentRoute == "riwayat",
                        onClick = { navController.navigate("riwayat") { launchSingleTop = true } },
                        icon = { Icon(Icons.Default.ReceiptLong, contentDescription = null) },
                        label = { Text("Riwayat") }
                    )
                    NavigationBarItem(
                        selected = currentRoute == "profil",
                        onClick = { navController.navigate("profil") { launchSingleTop = true } },
                        icon = { Icon(Icons.Default.Person, contentDescription = null) },
                        label = { Text("Profil") }
                    )
                }
            }
        }
    ) { innerPadding ->
        NavHost(
            navController = navController,
            startDestination = "onboarding",
            modifier = Modifier.padding(innerPadding)
        ) {
            composable("onboarding") {
                OnboardingScreen(onStart = {
                    navController.navigate("beranda") {
                        popUpTo("onboarding") { inclusive = true }
                    }
                })
            }
            composable("beranda") {
                BerandaScreen(
                    vm = vm,
                    onOpenScan = { navController.navigate("scan") },
                    onOpenDapur = { navController.navigate("dapur") },
                    onOpenRiwayat = { navController.navigate("riwayat") },
                    onOpenResep = { navController.navigate("resep") },
                    onSelectRecipe = { id -> navController.navigate("detail/$id") }
                )
            }
            composable("scan") {
                ScanStrukScreen(
                    vm = vm,
                    onBack = { navController.popBackStack() },
                    onScanComplete = { navController.navigate("hasil") },
                    onManualSaved = {
                        navController.navigate("dapur") {
                            popUpTo("beranda")
                        }
                    }
                )
            }
            composable("hasil") {
                HasilScanScreen(
                    vm = vm,
                    onBack = { navController.popBackStack() },
                    onSaved = {
                        navController.navigate("dapur") {
                            popUpTo("beranda")
                        }
                    }
                )
            }
            composable("dapur") {
                DapurScreen(
                    vm = vm,
                    onOpenResep = { navController.navigate("resep") }
                )
            }
            composable("resep") {
                RekomendasiResepScreen(
                    vm = vm,
                    onBack = { navController.popBackStack() },
                    onSelectRecipe = { id -> navController.navigate("detail/$id") }
                )
            }
            composable("detail/{recipeId}") { backStack ->
                val recipeId = backStack.arguments?.getString("recipeId") ?: "r1"
                DetailResepScreen(
                    vm = vm,
                    recipeId = recipeId,
                    onBack = { navController.popBackStack() }
                )
            }
            composable("riwayat") {
                RiwayatScreen(vm = vm)
            }
            composable("profil") {
                ProfilScreen(
                    vm = vm,
                    onLogout = {
                        navController.navigate("onboarding") {
                            popUpTo(0) { inclusive = true }
                        }
                    }
                )
            }
        }
    }
}
