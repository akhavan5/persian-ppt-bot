package ir.pptsaz.app

import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext

/**
 * تبلیغ همسان به شکل یک کارت لابه‌لای فهرست فایل‌ها.
 * - تپسل (وقتی شبکه‌ی آن فروشگاه tapsell است): دو جایگاه جدا دارد؛ بنر همسان و ویدئو همسان.
 * - ادیوری: یک جایگاه همسان دارد؛ فقط در جایگاه «بنر همسان» نمایش داده می‌شود تا دو کارت پشت‌سرهم نیاید.
 * - both (هر دو شبکه): همان جایگاه «بنر همسان» به ازای هر نمایش بین دو شبکه تقسیم می‌شود (Ads.tapsellFirst / countShown)؛ جایگاه «ویدئو همسان» فقط تپسل است.
 * صفحه‌ها همچنان با [bannerZone] / [videoZone] کار می‌کنند؛ مقدار خالی یعنی آن جایگاه خاموش است.
 */
object AdsNative {
    private const val ADIVERY = "adivery"

    val bannerZone: String get() = when {
        TapsellAds.nativeOn(TapsellAds.nativeBannerZone) -> TapsellAds.nativeBannerZone
        AdiveryAds.nativeOn -> ADIVERY
        else -> ""
    }
    val videoZone: String get() = if (TapsellAds.nativeOn(TapsellAds.nativeVideoZone)) TapsellAds.nativeVideoZone else ""

    fun on(zone: String) = BuildConfig.ADS_ENABLED && zone.isNotEmpty()

    @Composable
    fun Card(zone: String, paid: Boolean, modifier: Modifier = Modifier) {
        if (!on(zone) || paid || Ads.adFree()) return
        val ctx = LocalContext.current
        // هر دو شبکه روشن (both): جایگاه «بنر همسان» بین تپسل و ادیوری به ازای هر نمایش تقسیم می‌شود (ویدئو همسان فقط تپسل است)
        val useAdivery = remember {
            when {
                zone == ADIVERY -> true
                zone == TapsellAds.nativeBannerZone && AdiveryAds.nativeOn -> {
                    val t = Ads.tapsellFirst(ctx, "native")
                    Ads.countShown(ctx, "native", t)
                    !t
                }
                else -> false
            }
        }
        if (useAdivery) AdiveryAds.NativeCard(modifier) else TapsellAds.NativeCard(zone, modifier)
    }
}
