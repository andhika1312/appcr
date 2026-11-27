local WARNA_UNGU = { 192, 132, 252 }
local WARNA_SISTEM = { 148, 163, 184 }
local WARNA_REPORT = { 253, 186, 116 }

local channels = {
    me = { label = 'ME', color = WARNA_UNGU, range = 20 },
    ['do'] = { label = 'DO', color = WARNA_UNGU, range = 20 },
    ooc = { label = 'OOC', color = { 203, 213, 225 }, range = 20 },
    try = { label = 'TRY', color = WARNA_UNGU, range = 20 },
}

local lastMessage = {}
local lastReport = {}
local lastJob = {}
local lastSuggestionRequest = {}

-- Daftar command dasar (admin = hanya admin, job = hanya job tertentu)
local commandSuggestions = {
    { name = 'me', help = 'Deskripsikan aksi karakter', params = { { name = 'aksi' } } },
    { name = 'do', help = 'Deskripsikan situasi atau lingkungan sekitar', params = { { name = 'deskripsi' } } },
    { name = 'try', help = 'Coba lakukan aksi (acak: berhasil / gagal)', params = { { name = 'aksi' } } },
    { name = 'ooc', help = 'Pesan lokal di luar karakter', params = { { name = 'pesan' } } },
    { name = 'report', help = 'Kirim report ke admin (admin: buka daftar report)', params = { { name = 'isi' } } },
    { name = 'afk', help = 'Tampilkan / sembunyikan tulisan AFK di atas kepala' },
    { name = 'closereport', help = 'Tutup report (pemain: report sendiri, admin: sebutkan id)', params = { { name = 'id report' } } },
    { name = 'joinreport', help = 'Masuk ke chat report berdasarkan ID', params = { { name = 'id report' } }, admin = true },
    { name = 'goreport', help = 'Pergi ke pemain pelapor (ped khusus report)', admin = true },
    { name = 'keluarreport', help = 'Keluar mode report & kembali ke posisi awal', admin = true },
    { name = 'announce', help = 'Pengumuman ke seluruh warga', params = { { name = 'isi' } }, admin = true },
}
for key, cfg in pairs(Config.Job) do
    commandSuggestions[#commandSuggestions + 1] = {
        name = key, help = cfg.bantuan, params = { { name = 'pesan' } }, job = cfg.job,
    }
end

-- ---------- helper umum ----------

local function addMessage(target, message)
    TriggerClientEvent('chat:addMessage', target, message)
end

exports('addMessage', addMessage)

local function sistem(target, teks)
    addMessage(target, { label = 'SISTEM', color = WARNA_SISTEM, args = { teks } })
end

local function cleanText(text)
    if type(text) ~= 'string' or #text > 1024 then return nil end
    text = text:gsub('%c', ' '):match('^%s*(.-)%s*$')
    if text == '' then return nil end
    return text
end

local function getCharacter(source)
    if GetResourceState('qbx_core') ~= 'started' then return nil end
    local player = exports.qbx_core:GetPlayer(source)
    local data = player and player.PlayerData
    if not data or not data.charinfo then return nil end
    return data
end

local function hasCharacter(source)
    return getCharacter(source) ~= nil
end

local function isAdmin(source)
    if source <= 0 then return false end
    -- staff nxr_admin otomatis jadi admin report
    if GetResourceState('nxr_admin') == 'started' then
        local ok, staff = pcall(function() return exports.nxr_admin:IsStaff(source) end)
        if ok and staff then return true end
    end
    if IsPlayerAceAllowed(source, Config.AcePermission) then return true end
    for _, identifier in ipairs(GetPlayerIdentifiers(source)) do
        for _, boleh in ipairs(Config.AdminIdentifiers or {}) do
            if identifier == boleh then return true end
        end
    end
    if GetResourceState('qbx_core') == 'started' then
        for _, grup in ipairs(Config.QbxGrup or {}) do
            local ok, hasil = pcall(function() return exports.qbx_core:HasPermission(source, grup) end)
            if ok and hasil then return true end
        end
    end
    return false
end

local function namaKarakter(source)
    local data = getCharacter(source)
    if data and data.charinfo then
        local nama = ((data.charinfo.firstname or '') .. ' ' .. (data.charinfo.lastname or '')):match('^%s*(.-)%s*$')
        if nama ~= '' then return nama end
    end
    return GetPlayerName(source) or 'Warga'
end

local function punyaJob(source, daftarJob)
    local data = getCharacter(source)
    local namaJob = data and data.job and data.job.name
    if not namaJob then return false end
    for _, nama in ipairs(daftarJob) do
        if nama == namaJob then return true end
    end
    return false
end

-- ---------- chat lokal (/me /do /try /ooc) ----------

local function sendLocal(source, channelKey, rawText)
    if source <= 0 then return end
    local channel = channels[channelKey]
    local text = cleanText(rawText)
    if not channel or not text then return end
    if not hasCharacter(source) then
        sistem(source, 'Pilih karakter dulu - pesan tidak terkirim.')
        return
    end
    local ped = GetPlayerPed(source)
    if ped == 0 then return end

    local now = GetGameTimer()
    if lastMessage[source] and now - lastMessage[source] < 800 then
        -- pengirim diberi tahu supaya tahu harus mengirim ulang
        sistem(source, 'Terlalu cepat - tunggu sebentar lalu kirim ulang.')
        return
    end
    lastMessage[source] = now

    local position = GetEntityCoords(ped)
    local bucket = GetPlayerRoutingBucket(source)
    local sender = ('[%d]'):format(source)
    if channelKey == 'ooc' then
        sender = ('[%d] %s'):format(source, GetPlayerName(source) or 'Warga')
    end
    local message = { label = channel.label, color = channel.color, args = { sender, text } }
    if channelKey == 'me' then message.args = { ('* [%d] %s'):format(source, text) } end
    if channelKey == 'do' then message.args = { ('* [%d] %s'):format(source, text) } end
    local success
    if channelKey == 'try' then
        success = math.random(1, 2) == 1
        message.color = success and { 74, 222, 128 } or { 248, 113, 113 }
        -- hasil dikirim lewat field terpisah: chat menampilkannya setelah pengundian, bersama gelembung di atas kepala
        message.args = { ('* [%d] mencoba %s'):format(source, text) }
        message.result = success and 'ok' or 'fail'
    end
    for _, id in ipairs(GetPlayers()) do
        local target = tonumber(id)
        if GetPlayerRoutingBucket(target) == bucket then
            local targetPed = GetPlayerPed(target)
            if targetPed ~= 0 and #(GetEntityCoords(targetPed) - position) <= channel.range then
                addMessage(target, message)
                if channelKey == 'me' or channelKey == 'do' or channelKey == 'try' then
                    TriggerClientEvent('rpchat:overhead', target, source, channelKey, text, success)
                end
            end
        end
    end
end

-- ---------- tulisan AFK di atas kepala ----------
-- AFK manual (/afk) disimpan di statebag pemain (rpAfk), otomatis tersinkron ke semua klien.
-- daftarAfk['k<id>'] = { tipe = 'klon', netId = netId }  -> klon karakter admin saat mode report
local daftarAfk = {}

local function sinkronAfk()
    TriggerClientEvent('rpchat:afk:sinkron', -1, daftarAfk)
end

RegisterCommand('afk', function(source)
    if source <= 0 then return end
    if not hasCharacter(source) then
        sistem(source, 'Pilih karakter dulu.')
        return
    end
    local state = Player(source).state
    if state.rpAfk then
        state:set('rpAfk', nil, true)
        sistem(source, 'Status AFK dimatikan.')
    else
        state:set('rpAfk', true, true)
        sistem(source, 'Status AFK aktif - tulisan AFK muncul di atas kepalamu. Ketik /afk lagi untuk mematikan.')
    end
end, false)

RegisterNetEvent('rpchat:afk:minta', function()
    TriggerClientEvent('rpchat:afk:sinkron', source, daftarAfk)
end)

-- ---------- sistem report ----------
local laporan = {}        -- [idReport] = { id, pelapor, nama, pesan = {}, keluar }
local laporanPemain = {}  -- [serverId pelapor] = idReport
local adminReport = {}    -- [serverId admin] = idReport yang sedang dihubungkan
local modeReport = {}     -- [serverId admin] = { id, bucketAsal }
local klonAdmin = {}      -- [serverId admin] = netId klon
local idReportBerikut = 1
local riwayatReport = {}  -- report yang sudah ditutup (terbaru di depan, maks 50) untuk aplikasi

local function jam() return os.date('%H:%M') end

-- siapa saja yang melihat panel report ini: pelapor + admin yang terhubung
local function penerimaReport(r)
    local daftar = {}
    if not r.keluar then daftar[#daftar + 1] = r.pelapor end
    for admin, id in pairs(adminReport) do
        if id == r.id then daftar[#daftar + 1] = admin end
    end
    return daftar
end

local function kirimPanel(target, r, peran)
    TriggerClientEvent('rpchat:report:set', target, {
        id = r.id, pid = r.pelapor, nama = r.nama, peran = peran, pesan = r.pesan,
    })
end

local function tambahPesan(r, peran, dari, teks)
    local e = { peran = peran, dari = dari, teks = teks, waktu = jam() }
    r.pesan[#r.pesan + 1] = e
    if #r.pesan > 60 then table.remove(r.pesan, 1) end
    for _, target in ipairs(penerimaReport(r)) do
        TriggerClientEvent('rpchat:report:pesan', target, r.id, e)
    end
end

local function labelPelapor(r)
    return ('%s [ID %d]'):format(r.nama, r.pelapor)
end

local function buatReport(source, text)
    local r = {
        id = idReportBerikut, pelapor = source, nama = namaKarakter(source), pesan = {}, dibuat = os.time(),
    }
    idReportBerikut = idReportBerikut + 1
    laporan[r.id] = r
    laporanPemain[source] = r.id
    kirimPanel(source, r, 'pelapor')
    tambahPesan(r, 'pelapor', labelPelapor(r), text)
    sistem(source, ('Report #%d terkirim. Chat report tetap ada di bawah layar sampai admin menutupnya.'):format(r.id))
    for _, id in ipairs(GetPlayers()) do
        local admin = tonumber(id)
        if admin ~= source and isAdmin(admin) then
            addMessage(admin, {
                label = 'REPORT', color = WARNA_REPORT,
                args = { ('Report #%d - %s'):format(r.id, labelPelapor(r)), text },
            })
            sistem(admin, ('Ketik /report untuk membuka daftar report lalu klik report #%d.'):format(r.id))
        end
    end
end

local function sendReport(source, rawText)
    if source <= 0 then return end
    local text = cleanText(rawText)

    -- ADMIN: tanpa teks = buka daftar; dengan teks = balas ke report yang terhubung
    if isAdmin(source) then
        if not text then
            TriggerEvent('rpchat:internal:daftar', source)
            return
        end
        local r = laporan[adminReport[source] or -1]
        if not r then
            sistem(source, 'Kamu belum terhubung ke report manapun. Ketik /report lalu klik report yang ingin dijawab.')
            return
        end
        tambahPesan(r, 'admin', 'Admin ' .. (GetPlayerName(source) or '?'), text)
        return
    end

    -- PEMAIN
    if not text then return end
    if not hasCharacter(source) then
        sistem(source, 'Pilih karakter dulu.')
        return
    end
    local ada = laporan[laporanPemain[source] or -1]
    if ada then
        tambahPesan(ada, 'pelapor', labelPelapor(ada), text)
        return
    end
    local now = GetGameTimer()
    if lastReport[source] and now - lastReport[source] < Config.JedaReport then
        sistem(source, 'Report berikutnya bisa dikirim sebentar lagi.')
        return
    end
    lastReport[source] = now
    buatReport(source, text)
end

local function daftarReportUntuk(admin)
    local hasil = {}
    for id, r in pairs(laporan) do
        local pertama = r.pesan[1]
        local jumlahAdmin = 0
        for _, rid in pairs(adminReport) do
            if rid == id then jumlahAdmin = jumlahAdmin + 1 end
        end
        hasil[#hasil + 1] = {
            id = id, pid = r.pelapor, nama = r.nama,
            teks = pertama and pertama.teks or '',
            jumlah = #r.pesan, jumlahAdmin = jumlahAdmin,
            terhubung = adminReport[admin] == id,
        }
    end
    table.sort(hasil, function(a, b) return a.id < b.id end)
    return hasil
end

AddEventHandler('rpchat:internal:daftar', function(admin)
    TriggerClientEvent('rpchat:report:daftar', admin, daftarReportUntuk(admin))
end)

local function gabungReport(source, id)
    if not isAdmin(source) then return end
    id = tonumber(id)
    local r = id and laporan[id]
    if not r then
        sistem(source, 'Report tidak ditemukan atau sudah ditutup.')
        return
    end
    local sebelumnya = adminReport[source]
    adminReport[source] = id
    kirimPanel(source, r, 'admin')
    sistem(source, ('Kamu terhubung ke REPORT #%d - %s. Pesan di tab ADM / /report [pesan] hanya masuk ke report ini.'):format(id, labelPelapor(r)))
    if sebelumnya ~= id then
        tambahPesan(r, 'sistem', 'SISTEM', ('Admin %s bergabung ke report ini.'):format(GetPlayerName(source) or '?'))
    end
end

RegisterNetEvent('rpchat:report:gabung', function(id)
    gabungReport(source, id)
end)

RegisterCommand('joinreport', function(source, args)
    if source <= 0 then return end
    gabungReport(source, args[1])
end, false)

local function tutupReport(r, oleh, pelaporKeluar)
    if pelaporKeluar then r.keluar = true end
    local penerima = penerimaReport(r)
    for _, target in ipairs(penerima) do
        TriggerClientEvent('rpchat:report:hapus', target, r.id)
        sistem(target, ('Report #%d (%s) telah ditutup oleh %s.'):format(r.id, labelPelapor(r), oleh))
    end
    for admin, id in pairs(adminReport) do
        if id == r.id then adminReport[admin] = nil end
    end
    for admin, mode in pairs(modeReport) do
        if mode.id == r.id then
            sistem(admin, 'Report yang kamu datangi sudah ditutup. Ketik /keluarreport untuk kembali ke posisi awal.')
        end
    end
    -- simpan ringkasan untuk tab "Selesai" di aplikasi
    local salin = {}
    for i = math.max(1, #r.pesan - 29), #r.pesan do salin[#salin + 1] = r.pesan[i] end
    table.insert(riwayatReport, 1, {
        id = r.id, pid = r.pelapor, nama = r.nama, teks = r.pesan[1] and r.pesan[1].teks or '',
        jumlah = #r.pesan, dibuat = r.dibuat, ditutup = os.time(), oleh = oleh, status = 'selesai', pesan = salin,
    })
    while #riwayatReport > 50 do table.remove(riwayatReport) end
    laporanPemain[r.pelapor] = nil
    laporan[r.id] = nil
end

RegisterCommand('closereport', function(source, args)
    if source <= 0 then return end
    if not isAdmin(source) then
        -- pemain biasa: tutup report miliknya sendiri
        local milik = laporan[laporanPemain[source] or -1]
        if not milik then
            sistem(source, 'Kamu tidak punya report yang sedang aktif.')
            return
        end
        tutupReport(milik, 'pelapor (' .. milik.nama .. ')', false)
        return
    end
    local id = tonumber(args[1]) or adminReport[source]
    local r = id and laporan[id]
    if not r then
        sistem(source, 'Report tidak ditemukan. Pakai: /closereport [id report]')
        return
    end
    tutupReport(r, 'admin ' .. (GetPlayerName(source) or '?'), false)
end, false)

-- ---------- /goreport & /keluarreport ----------

RegisterCommand('goreport', function(source)
    if source <= 0 then return end
    if not isAdmin(source) then
        sistem(source, 'Command ini hanya untuk admin.')
        return
    end
    local r = laporan[adminReport[source] or -1]
    if not r then
        sistem(source, 'Kamu belum terhubung ke report. Ketik /report lalu klik report yang ingin didatangi.')
        return
    end
    local pedTarget = GetPlayerPed(r.pelapor)
    if pedTarget == 0 then
        sistem(source, 'Pemain pelapor tidak ditemukan.')
        return
    end
    local pos = GetEntityCoords(pedTarget)
    local mode = modeReport[source]
    local lanjut = mode ~= nil
    if not mode then
        mode = { bucketAsal = GetPlayerRoutingBucket(source) }
        modeReport[source] = mode
    end
    mode.id = r.id
    SetPlayerRoutingBucket(source, GetPlayerRoutingBucket(r.pelapor))
    TriggerClientEvent('rpchat:report:masuk', source, {
        x = pos.x + 1.5, y = pos.y, z = pos.z, lanjut = lanjut,
    })
    sistem(source, ('Mode report aktif: kamu menuju %s (report #%d). Ketik /keluarreport untuk kembali.'):format(labelPelapor(r), r.id))
end, false)

local function hapusKlon(admin)
    local netId = klonAdmin[admin]
    klonAdmin[admin] = nil
    if daftarAfk['k' .. admin] then
        daftarAfk['k' .. admin] = nil
        sinkronAfk()
    end
    if netId then
        SetTimeout(500, function()
            local entity = NetworkGetEntityFromNetworkId(netId)
            if entity and entity ~= 0 and DoesEntityExist(entity) then DeleteEntity(entity) end
        end)
    end
end

RegisterCommand('keluarreport', function(source)
    if source <= 0 then return end
    if not isAdmin(source) then
        sistem(source, 'Command ini hanya untuk admin.')
        return
    end
    local mode = modeReport[source]
    if not mode then
        sistem(source, 'Kamu tidak sedang dalam mode report.')
        return
    end
    SetPlayerRoutingBucket(source, mode.bucketAsal or 0)
    modeReport[source] = nil
    TriggerClientEvent('rpchat:report:keluar', source)
    hapusKlon(source)
    sistem(source, 'Mode report selesai - kamu kembali ke posisi dan ped awal.')
end, false)

-- klien admin melaporkan klon karakter utamanya (untuk tulisan AFK)
RegisterNetEvent('rpchat:report:klon', function(netId)
    local src = source
    if not modeReport[src] or type(netId) ~= 'number' then return end
    klonAdmin[src] = netId
    daftarAfk['k' .. src] = { tipe = 'klon', netId = netId }
    sinkronAfk()
end)

-- ---------- siaran job & pengumuman ----------

local function siarkan(label, warna, judul, sub, teks)
    local pesan = {
        label = label, color = warna,
        args = { judul .. ' | ' .. sub, teks },
        banner = { judul = judul, sub = sub, teks = teks },
    }
    for _, id in ipairs(GetPlayers()) do
        addMessage(tonumber(id), pesan)
    end
end

for key, cfg in pairs(Config.Job) do
    RegisterCommand(key, function(source, args)
        if source <= 0 then return end
        if not hasCharacter(source) then
            sistem(source, 'Pilih karakter dulu.')
            return
        end
        if not punyaJob(source, cfg.job) then
            sistem(source, ('Command /%s hanya bisa dipakai oleh job %s.'):format(key, cfg.judul))
            return
        end
        local teks = cleanText(table.concat(args, ' '))
        if not teks then
            sistem(source, ('Pakai: /%s [pesan]'):format(key))
            return
        end
        local now = GetGameTimer()
        if lastJob[source] and now - lastJob[source] < Config.JedaJob then
            sistem(source, 'Tunggu sebentar sebelum membuat siaran lagi.')
            return
        end
        lastJob[source] = now
        siarkan(cfg.label, cfg.warna, cfg.judul, namaKarakter(source), teks)
    end, false)
end

RegisterCommand('announce', function(source, args)
    if source <= 0 then return end
    if not isAdmin(source) then
        sistem(source, 'Command ini hanya untuk admin.')
        return
    end
    local teks = cleanText(table.concat(args, ' '))
    if not teks then
        sistem(source, 'Pakai: /announce [isi pengumuman]')
        return
    end
    siarkan('PENGUMUMAN', { 192, 132, 252 }, 'PENGUMUMAN', Config.NamaServer, teks)
end, false)

-- ---------- command dasar & event ----------

RegisterNetEvent('rpchat:submit', function(mode, text)
    if mode == 'report' then
        sendReport(source, text)
    elseif mode == 'ic' then
        sendLocal(source, 'ooc', text)
    elseif channels[mode] then
        sendLocal(source, mode, text)
    end
end)

RegisterNetEvent('rpchat:say', function(text)
    sendLocal(source, 'ooc', text)
end)

for _, name in ipairs({ 'me', 'do', 'try', 'ooc', 'report' }) do
    if GetConvar('rpchat:enable_' .. name, 'true') == 'true' then
        RegisterCommand(name, function(source, args)
            local text = table.concat(args, ' ')
            if name == 'report' then sendReport(source, text) else sendLocal(source, name, text) end
        end, false)
    end
end

RegisterNetEvent('rpchat:requestSuggestions', function()
    local player = source
    local now = GetGameTimer()
    if lastSuggestionRequest[player] and now - lastSuggestionRequest[player] < 750 then return end
    lastSuggestionRequest[player] = now

    local admin = isAdmin(player)
    local suggestions, dipakai = {}, {}
    for _, suggestion in ipairs(commandSuggestions) do
        local boleh = GetConvar('rpchat:enable_' .. suggestion.name, 'true') == 'true'
        if suggestion.admin and not admin then boleh = false end
        if suggestion.job and not punyaJob(player, suggestion.job) then boleh = false end
        if boleh then
            dipakai[suggestion.name] = true
            suggestions[#suggestions + 1] = {
                name = '/' .. suggestion.name, help = suggestion.help, params = suggestion.params,
            }
        end
    end
    for _, command in ipairs(GetRegisteredCommands()) do
        local name = command.name
        if name ~= 'rpchat_open' and name ~= 'ic' and not dipakai[name]
            and IsPlayerAceAllowed(player, 'command.' .. name) then
            suggestions[#suggestions + 1] = { name = '/' .. name }
        end
    end
    TriggerClientEvent('rpchat:suggestions', player, suggestions)
    TriggerClientEvent('rpchat:afk:sinkron', player, daftarAfk)
end)

AddEventHandler('playerDropped', function()
    local src = source
    lastMessage[src] = nil
    lastReport[src] = nil
    lastJob[src] = nil
    lastSuggestionRequest[src] = nil

    adminReport[src] = nil
    if modeReport[src] then
        modeReport[src] = nil
        hapusKlon(src)
    end
    local r = laporan[laporanPemain[src] or -1]
    if r then tutupReport(r, 'sistem (pelapor keluar dari server)', true) end
end)


-- ---------- API untuk aplikasi Culture Admin (dipanggil nxr_admin) ----------

local function jumlahAdminReport(id)
    local n = 0
    for _, rid in pairs(adminReport) do
        if rid == id then n = n + 1 end
    end
    return n
end

exports('ApiReports', function()
    local aktif = {}
    for id, r in pairs(laporan) do
        local n = jumlahAdminReport(id)
        aktif[#aktif + 1] = {
            id = id, pid = r.pelapor, nama = r.nama, teks = r.pesan[1] and r.pesan[1].teks or '',
            jumlah = #r.pesan, dibuat = r.dibuat, jumlah_admin = n,
            status = (n > 0 or r.diproses) and 'diproses' or 'baru',
        }
    end
    table.sort(aktif, function(a, b) return a.id > b.id end)
    local selesai = {}
    for i, e in ipairs(riwayatReport) do
        selesai[i] = { id = e.id, pid = e.pid, nama = e.nama, teks = e.teks, jumlah = e.jumlah, dibuat = e.dibuat,
            ditutup = e.ditutup, oleh = e.oleh, status = 'selesai' }
    end
    return { aktif = aktif, selesai = selesai }
end)

exports('ApiReportDetail', function(id)
    id = tonumber(id)
    local r = id and laporan[id]
    if r then
        local n = jumlahAdminReport(id)
        return { id = r.id, pid = r.pelapor, nama = r.nama, pesan = r.pesan, dibuat = r.dibuat, aktif = true,
            status = (n > 0 or r.diproses) and 'diproses' or 'baru' }
    end
    for _, e in ipairs(riwayatReport) do
        if e.id == id then
            return { id = e.id, pid = e.pid, nama = e.nama, pesan = e.pesan, dibuat = e.dibuat, ditutup = e.ditutup,
                oleh = e.oleh, aktif = false, status = 'selesai' }
        end
    end
    return nil
end)

exports('ApiReportReply', function(id, admin, teks)
    id = tonumber(id)
    local r = id and laporan[id]
    teks = cleanText(teks)
    if not r or not teks then return false end
    r.diproses = true
    tambahPesan(r, 'admin', 'Admin ' .. tostring(admin or '?'), teks)
    return true
end)

exports('ApiReportClose', function(id, oleh)
    id = tonumber(id)
    local r = id and laporan[id]
    if not r then return false end
    tutupReport(r, tostring(oleh or 'admin web'), false)
    return true
end)
