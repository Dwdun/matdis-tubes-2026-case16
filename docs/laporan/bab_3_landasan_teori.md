# BAB III LANDASAN TEORI

## 3.1 Teori Graf

### 3.1.1 Pengertian Graf

Graf merupakan struktur matematika yang digunakan untuk merepresentasikan hubungan antara objek. Sebuah graf dapat dinyatakan sebagai pasangan \(G=(V,E)\), dengan \(V\) merupakan himpunan simpul (*vertex*) dan \(E\) merupakan himpunan sisi (*edge*) yang menghubungkan pasangan simpul. Graf digunakan untuk memodelkan berbagai bentuk hubungan, misalnya hubungan antarlokasi, jaringan, dan konflik antarobjek (Rosen, 2019; Munir, 2020).

Dalam pemodelan graf, objek yang dikaji direpresentasikan sebagai simpul, sedangkan hubungan antara dua objek direpresentasikan sebagai sisi. Dengan demikian, suatu permasalahan dapat dianalisis melalui struktur hubungan antarsimpul tanpa harus menggambarkan seluruh karakteristik objek secara fisik.

### 3.1.2 Simpul dan Sisi

Simpul adalah elemen yang mewakili objek dalam graf. Sisi adalah hubungan yang menghubungkan dua simpul. Jika simpul \(u\) dan \(v\) saling terhubung, sisi tersebut dapat ditulis sebagai \(\{u,v\}\). Pada graf tak berarah, pasangan \(\{u,v\}\) menyatakan hubungan yang sama dengan \(\{v,u\}\).

Dalam proyek ini, simpul yang diwarnai merepresentasikan zona. Sisi konflik menghubungkan dua zona yang tidak boleh ditempatkan pada sesi evakuasi yang sama. Oleh karena itu, keberadaan sisi menyatakan adanya batasan terhadap penempatan kedua zona ke dalam satu sesi.

### 3.1.3 Derajat Simpul

Derajat suatu simpul adalah banyaknya simpul lain yang bertetangga langsung dengannya. Derajat simpul \(v\) ditulis sebagai \(d(v)\). Himpunan tetangga dari \(v\) dapat ditulis sebagai \(N(v)\), sehingga pada graf sederhana derajatnya dinyatakan dengan:

\[
d(v)=|N(v)|
\]

Simpul dengan derajat tinggi memiliki hubungan langsung dengan lebih banyak simpul lain. Informasi derajat dapat digunakan untuk menentukan prioritas pemrosesan simpul pada algoritma pewarnaan graf, termasuk sebagai kriteria pemecah seri dalam pemilihan simpul DSATUR (Lewis, 2021).

### 3.1.4 Graf Tak Berarah Sederhana

Graf tak berarah adalah graf yang sisi-sisinya tidak memiliki orientasi. Artinya, hubungan antara simpul \(u\) dan \(v\) berlaku dua arah. Sebagai contoh, jika \(u\) berhubungan dengan \(v\), maka \(v\) juga berhubungan dengan \(u\).

Graf sederhana adalah graf yang tidak memiliki *loop* (sisi dari suatu simpul ke dirinya sendiri) dan tidak memiliki sisi ganda yang menghubungkan pasangan simpul yang sama. Model konflik pada proyek ini menggunakan graf tak berarah sederhana karena konflik antara dua zona bersifat simetris: apabila zona pertama berkonflik dengan zona kedua, hubungan sebaliknya juga berlaku. Satu pasangan zona cukup direpresentasikan oleh satu sisi (Rosen, 2019; Munir, 2020).

## 3.2 Graph Coloring

### 3.2.1 Definisi Graph Coloring

*Graph coloring* atau pewarnaan graf adalah proses memberikan warna kepada simpul-simpul graf dengan aturan bahwa dua simpul yang bertetangga langsung tidak boleh memiliki warna yang sama. Pewarnaan yang memenuhi aturan tersebut disebut pewarnaan simpul yang valid (*proper vertex coloring*).

Secara matematis, pewarnaan dapat dinyatakan sebagai fungsi \(c:V\rightarrow\{1,2,\ldots,k\}\). Pewarnaan dinyatakan valid apabila untuk setiap sisi \(\{u,v\}\in E\) berlaku:

\[
c(u)\ne c(v)
\]

Dengan demikian, setiap pasangan simpul yang dihubungkan oleh sisi harus memperoleh warna berbeda. Warna merupakan label kelompok; angka warna tidak dengan sendirinya menunjukkan urutan pelaksanaan kelompok tersebut (Rosen, 2019; Lewis, 2021).

### 3.2.2 Bilangan Kromatik

Bilangan kromatik suatu graf, yang ditulis sebagai \(\chi(G)\), adalah jumlah warna minimum yang diperlukan untuk menghasilkan pewarnaan simpul yang valid. Jika suatu graf dapat diwarnai secara valid menggunakan \(k\) warna, maka berlaku \(\chi(G)\leq k\). Namun, hasil dari suatu algoritma heuristik belum tentu merupakan jumlah warna minimum untuk setiap graf (Lewis, 2021).

Sebagai contoh, pada graf lengkap dengan tiga simpul, setiap simpul terhubung dengan dua simpul lainnya. Karena setiap pasangan simpul saling bertetangga, ketiga simpul harus menggunakan warna berbeda. Oleh sebab itu, bilangan kromatik graf lengkap tersebut adalah tiga.

### 3.2.3 Graph Coloring sebagai Model Penjadwalan

Pewarnaan graf dapat diterapkan pada permasalahan penjadwalan yang memiliki batasan konflik. Objek yang tidak boleh dijadwalkan pada waktu atau kelompok yang sama direpresentasikan sebagai simpul yang dihubungkan oleh sisi. Setiap warna kemudian mewakili satu kelompok atau slot penjadwalan. Simpul yang tidak terhubung secara langsung dapat memperoleh warna yang sama selama tidak ada batasan konflik lain yang dilanggar (Lewis, 2021).

Pada proyek ini, zona direpresentasikan sebagai simpul, sedangkan sisi merepresentasikan konflik antarzona. Warna digunakan sebagai label sesi atau gelombang evakuasi. Dua zona yang dihubungkan oleh sisi konflik tidak boleh ditempatkan pada sesi yang sama. Tempat berlindung dan titik sarang tidak termasuk simpul yang diwarnai; keduanya digunakan sebagai informasi tujuan dan acuan jarak sesuai kontrak data proyek.

Model konflik dibentuk dari dua aturan. Pertama, dua zona yang terhubung melalui jalur sempit ditetapkan berkonflik. Kedua, ketika peristiwa gangguan sarang (*hazard_disturbed*) terjadi, zona-zona yang berada dalam radius peristiwa terhadap titik sarang dibuat saling berkonflik. Dalam aturan kedua, pasangan zona di dalam radius membentuk klik, yaitu setiap pasangan zona di dalam himpunan tersebut dihubungkan oleh sisi.

Karena sisi konflik dapat bertambah setelah suatu peristiwa, graf pada proyek ini bersifat dinamis. `step` menunjukkan waktu terjadinya peristiwa dan proses pembaruan jadwal, sedangkan warna menunjukkan sesi dalam satu jadwal. Kedua hal tersebut merupakan dua hal yang berbeda. Setelah graf berubah, pewarnaan dapat diperbaiki pada simpul yang terdampak (*local repair*) atau dihitung ulang untuk seluruh graf (*full recolor*), sesuai kebijakan yang diuji. Skenario penjadwalan dalam proyek ini merupakan simulasi pemodelan, bukan pernyataan bahwa penjadwalan evakuasi tersebut benar-benar diterapkan pada kejadian yang diberitakan.

### 3.2.4 Algoritma Greedy

Algoritma *Greedy* merupakan pendekatan pewarnaan yang memproses simpul satu per satu berdasarkan urutan yang telah ditentukan. Ketika sebuah simpul diproses, algoritma memberikan warna bernomor positif terkecil yang belum digunakan oleh tetangga simpul tersebut. Setelah itu, algoritma melanjutkan ke simpul berikutnya sampai seluruh simpul memperoleh warna (Lewis, 2021).

Pada implementasi proyek ini, simpul diproses menurut urutan ID. Dengan urutan yang tetap, hasil pewarnaan dapat diulang dan dibandingkan pada pengujian yang sama. Meskipun sederhana, hasil Greedy dipengaruhi oleh urutan simpul. Karena itu, Greedy digunakan sebagai pendekatan pembanding (*baseline*) dan tidak selalu menghasilkan jumlah warna minimum.

### 3.2.5 Algoritma DSATUR

DSATUR merupakan algoritma heuristik pewarnaan graf yang menentukan simpul berikutnya berdasarkan derajat saturasi (*degree of saturation*). Derajat saturasi suatu simpul yang belum diwarnai adalah banyaknya warna berbeda yang telah digunakan oleh tetangga-tetangganya yang sudah diwarnai. Simpul dengan derajat saturasi terbesar diprioritaskan karena memiliki pilihan warna yang lebih terbatas (Brélaz, 1979; Lewis, 2021).

Setelah simpul terpilih, algoritma memberikan warna bernomor positif terkecil yang belum digunakan oleh tetangga simpul tersebut. Apabila terdapat beberapa simpul dengan derajat saturasi yang sama, implementasi proyek menggunakan derajat terbesar pada subgraf yang simpul-simpulnya belum diwarnai sebagai kriteria berikutnya. Jika masih seri, ID simpul terkecil dipilih. Aturan pemecah seri tersebut membuat hasil implementasi bersifat deterministik atau dapat diulang.

Secara ringkas, urutan pemilihan simpul DSATUR pada proyek ini adalah:

1. Memilih simpul belum berwarna dengan jumlah warna tetangga berbeda paling banyak.
2. Jika seri, memilih simpul dengan jumlah tetangga belum berwarna paling banyak.
3. Jika masih seri, memilih ID simpul terkecil.
4. Memberikan warna positif terkecil yang belum digunakan oleh tetangga simpul terpilih.
5. Mengulangi proses sampai seluruh simpul terwarnai.

DSATUR merupakan heuristik, sehingga jumlah warna yang dihasilkan tidak selalu menjadi bilangan kromatik untuk setiap graf. Dalam proyek ini, hasil DSATUR dibandingkan dengan Greedy menggunakan graf dan skenario yang sama untuk mengamati jumlah warna, perubahan warna setelah peristiwa, waktu pemrosesan, serta ukuran terkait urutan sesi.

## Daftar Pustaka

Brélaz, D. (1979). New methods to color the vertices of a graph. *Communications of the ACM, 22*(4), 251–256. https://doi.org/10.1145/359094.359101

Lewis, R. M. R. (2021). *Guide to graph colouring: Algorithms and applications* (2nd ed.). Springer. https://doi.org/10.1007/978-3-030-81054-2

Munir, R. (2020). *Matematika diskrit* (Revisi Ketujuh). Informatika Bandung.

Rosen, K. H. (2019). *Discrete mathematics and its applications* (8th ed.). McGraw-Hill Education.