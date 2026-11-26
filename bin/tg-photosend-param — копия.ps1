param (
    [string]$proxy = "http://89.208.85.78:443",
    [string]$BotToken,
    [string]$ChatId,
    [string]$beatmapset_id,
    [string]$FilePath
)

$url = "https://api.telegram.org/bot$BotToken/sendPhoto"

$boundary = [System.Guid]::NewGuid().ToString()
$LF = "`r`n"

$bgBytes = [System.IO.File]::ReadAllBytes($FilePath)
$fileName = Split-Path $FilePath -Leaf

$captionPath = "./captions/$beatmapset_id.txt"
$captionText = [System.IO.File]::ReadAllText($captionPath, [System.Text.Encoding]::UTF8)

$bodyParts = @()
$bodyParts += [System.Text.Encoding]::UTF8.GetBytes("--$boundary$LF")
$bodyParts += [System.Text.Encoding]::UTF8.GetBytes("Content-Disposition: form-data; name=`"chat_id`"$LF$LF")
$bodyParts += [System.Text.Encoding]::UTF8.GetBytes("@$ChatId$LF")
$bodyParts += [System.Text.Encoding]::UTF8.GetBytes("--$boundary$LF")
$bodyParts += [System.Text.Encoding]::UTF8.GetBytes("Content-Disposition: form-data; name=`"photo`"; filename=`"`"$LF")
$bodyParts += [System.Text.Encoding]::UTF8.GetBytes("Content-Type: application/octet-stream$LF$LF")
$bodyParts += $bgBytes
$bodyParts += [System.Text.Encoding]::UTF8.GetBytes("$LF")
$bodyParts += [System.Text.Encoding]::UTF8.GetBytes("--$boundary$LF")
$bodyParts += [System.Text.Encoding]::UTF8.GetBytes("Content-Disposition: form-data; name=`"caption`"$LF$LF")
$bodyParts += [System.Text.Encoding]::UTF8.GetBytes("$captionText$LF")
$bodyParts += [System.Text.Encoding]::UTF8.GetBytes("--$boundary--$LF")

$totalLength = 0
foreach ($part in $bodyParts) {
    $totalLength += $part.Length
}

$memoryStream = New-Object System.IO.MemoryStream($totalLength)
foreach ($part in $bodyParts) {
    $memoryStream.Write($part, 0, $part.Length)
}

$bodyBytes = $memoryStream.ToArray()
$memoryStream.Dispose()

$tempFile = [System.IO.Path]::GetTempFileName()
[System.IO.File]::WriteAllBytes($tempFile, $bodyBytes)

curl.exe --no-progress-meter `
    -X POST $url `
    -H "Content-Type: multipart/form-data; boundary=$boundary" `
    --data-binary "@$tempFile"

Remove-Item $tempFile