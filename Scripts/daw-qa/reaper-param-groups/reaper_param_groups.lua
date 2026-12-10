--[[
  reaper_param_groups.lua — Suite-wide generic DAW Parameter Group verifier (ABDShared).

  Environment variables:
    ABD_REAPER_PLUGIN            FX / VST3i name to insert (required or defaults to "ABD Synth")
    ABD_REAPER_EXPECTED_SECTIONS Comma-separated expected parameter group sections (optional)
    ABD_REAPER_MIN_GROUPED       Minimum count of parameters belonging to a named section (default 1)
    ABD_REAPER_REPORT            Output report JSON path (default ./reaper_param_groups_report.json)
    ABD_REAPER_QUIET             "1" suppresses message boxes (for automated runners)
--]]

local PLUGIN_NAME = os.getenv("ABD_REAPER_PLUGIN") or "ABD Synth"
local EXPECTED_CSV = os.getenv("ABD_REAPER_EXPECTED_SECTIONS") or ""
local MIN_GROUPED = tonumber(os.getenv("ABD_REAPER_MIN_GROUPED") or "1") or 1
local REPORT_PATH = os.getenv("ABD_REAPER_REPORT") or "reaper_param_groups_report.json"
local QUIET = (os.getenv("ABD_REAPER_QUIET") == "1")

local HOST_PSEUDO = { bypass = true, program = true, wet = true, delta = true, dry = true }

local function trim(s)
    return (s:gsub("^%s+", ""):gsub("%s+$", ""))
end

local function jsonEscape(s)
    return (tostring(s):gsub("\\", "\\\\"):gsub("\"", "\\\""):gsub("\n", "\\n"):gsub("\r", "\\r"))
end

local function parseCsv(csv)
    local out = {}
    for item in tostring(csv):gmatch("([^,]+)") do
        local t = trim(item)
        if t ~= "" then table.insert(out, t) end
    end
    return out
end

local function isPseudoParam(name)
    local lower = trim(name):lower()
    if HOST_PSEUDO[lower] then return true end
    if lower:match("^midi%s+cc") then return true end
    return false
end

local function writeReport(payload)
    local f = io.open(REPORT_PATH, "w")
    if not f then return false end
    f:write(payload)
    f:close()
    return true
end

local function main()
    reaper.Undo_BeginBlock()
    local trackIdx = reaper.CountTracks(0)
    reaper.InsertTrackAtIndex(trackIdx, false)
    local track = reaper.GetTrack(0, trackIdx)

    local candidates = { "VST3i: " .. PLUGIN_NAME, "VST3: " .. PLUGIN_NAME, PLUGIN_NAME }
    local fxIdx = -1
    local resolvedName = ""
    for _, cand in ipairs(candidates) do
        local idx = reaper.TrackFX_AddByName(track, cand, false, -1)
        if idx >= 0 then
            fxIdx = idx
            resolvedName = cand
            break
        end
    end

    local ok = false
    local reason = ""
    local groupedCount = 0
    local ungroupedNonHost = {}
    local seenSections = {}

    if fxIdx < 0 then
        reason = "Plugin not found in REAPER FX list: " .. PLUGIN_NAME
    else
        local total = reaper.TrackFX_GetNumParams(track, fxIdx)
        for p = 0, total - 1 do
            local _, pName = reaper.TrackFX_GetParamName(track, fxIdx, p, "")
            local _, secName = reaper.TrackFX_GetParamSectionName(track, fxIdx, p, "")
            secName = trim(secName)
            if secName ~= "" then
                groupedCount = groupedCount + 1
                seenSections[secName] = (seenSections[secName] or 0) + 1
            elseif not isPseudoParam(pName) then
                table.insert(ungroupedNonHost, pName)
            end
        end

        local expected = parseCsv(EXPECTED_CSV)
        local missingSections = {}
        for _, sec in ipairs(expected) do
            if not seenSections[sec] then table.insert(missingSections, sec) end
        end

        if groupedCount < MIN_GROUPED then
            reason = string.format("Grouped param count %d < minimum %d", groupedCount, MIN_GROUPED)
        elseif #missingSections > 0 then
            reason = "Missing expected sections: " .. table.concat(missingSections, ", ")
        elseif #ungroupedNonHost > 0 then
            reason = "Ungrouped non-host params: " .. table.concat(ungroupedNonHost, ", ")
        else
            ok = true
        end
    end

    reaper.DeleteTrack(track)
    reaper.Undo_EndBlock("ABD REAPER Param Group Check", -1)

    local json = string.format(
        '{"ok":%s,"plugin":"%s","resolved":"%s","groupedCount":%d,"reason":"%s"}',
        ok and "true" or "false",
        jsonEscape(PLUGIN_NAME),
        jsonEscape(resolvedName),
        groupedCount,
        jsonEscape(reason)
    )
    writeReport(json)
    if not QUIET and not ok then
        reaper.ShowMessageBox(reason, "ABD REAPER Param Groups", 0)
    end
end

main()
