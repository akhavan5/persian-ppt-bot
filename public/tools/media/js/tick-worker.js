/* تایمر جدا از صفحه: وقتی زبانه در پس‌زمینه است هم ترکیب تصویر متوقف نمی‌شود */
var t = 0;
onmessage = function (e) { clearInterval(t); if (e.data) t = setInterval(function () { postMessage(0); }, e.data); };
