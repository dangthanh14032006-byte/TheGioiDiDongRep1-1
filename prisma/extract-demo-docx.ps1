param([Parameter(Mandatory=$true)][string]$SourcePath, [Parameter(Mandatory=$true)][string]$OutputPath)

Add-Type -AssemblyName System.IO.Compression.FileSystem
$archive = [IO.Compression.ZipFile]::OpenRead((Resolve-Path -LiteralPath $SourcePath).Path)
try {
  $entry = $archive.GetEntry('word/document.xml')
  if (-not $entry) { throw 'DOCX không có word/document.xml' }
  $reader = [IO.StreamReader]::new($entry.Open())
  try { [xml]$document = $reader.ReadToEnd() } finally { $reader.Dispose() }
} finally { $archive.Dispose() }
$ns = [Xml.XmlNamespaceManager]::new($document.NameTable)
$ns.AddNamespace('w', 'http://schemas.openxmlformats.org/wordprocessingml/2006/main')
$body = $document.SelectSingleNode('//w:body', $ns)
$intro = (($body.SelectNodes('./w:p', $ns) | Select-Object -First 2 | ForEach-Object { ($_.SelectNodes('.//w:t', $ns) | ForEach-Object { $_.InnerText }) -join '' }) -join ' ')
if ($intro -notmatch 'giả lập') { throw 'Tệp không ghi rõ đây là dữ liệu giả lập; dừng nhập.' }
$tables = $body.SelectNodes('./w:tbl', $ns)
if ($tables.Count -ne 9) { throw "Cần 9 bảng, thấy $($tables.Count)." }
$kinds = @('policy', 'installment', 'branch', 'product', 'product', 'product', 'product', 'product', 'order')
$categories = @($null, $null, $null, 'dien-thoai', 'laptop', 'tablet', 'phu-kien', 'smartwatch', $null)
$expected = @(10, 7, 73, 5001, 4001, 2501, 6001, 2501, 3001)
$writer = [IO.StreamWriter]::new($OutputPath, $false, [Text.UTF8Encoding]::new($false))
try {
  for ($tableIndex = 0; $tableIndex -lt $tables.Count; $tableIndex++) {
    $rows = $tables[$tableIndex].SelectNodes('./w:tr', $ns)
    if ($rows.Count -ne $expected[$tableIndex]) { throw "Bảng $tableIndex có $($rows.Count) hàng, chờ $($expected[$tableIndex])." }
    $headers = @($rows[0].SelectNodes('./w:tc', $ns) | ForEach-Object { ($_.SelectNodes('.//w:t', $ns) | ForEach-Object { $_.InnerText }) -join '' })
    for ($rowIndex = 1; $rowIndex -lt $rows.Count; $rowIndex++) {
      $values = @($rows[$rowIndex].SelectNodes('./w:tc', $ns) | ForEach-Object { ($_.SelectNodes('.//w:t', $ns) | ForEach-Object { $_.InnerText }) -join '' })
      if ($values.Count -ne $headers.Count) { throw "Bảng $tableIndex, hàng $rowIndex sai số cột." }
      $payload = @{}
      for ($column = 0; $column -lt $headers.Count; $column++) { $payload[$headers[$column]] = $values[$column] }
      $key = if ($tableIndex -eq 0) { "policy-$rowIndex" } elseif ($tableIndex -eq 1) { $values[0] } else { $values[0] }
      $record = @{ sourceKey = "demo-docx:$($kinds[$tableIndex]):$key"; sourceName = [IO.Path]::GetFileName($SourcePath); kind = $kinds[$tableIndex]; name = if ($tableIndex -ge 3 -and $tableIndex -le 7) { $values[1] } else { $values[0] }; categorySlug = $categories[$tableIndex]; payload = $payload }
      $writer.WriteLine(($record | ConvertTo-Json -Compress -Depth 5))
    }
    Write-Output "$($kinds[$tableIndex]) $($categories[$tableIndex]): $($rows.Count - 1)"
  }
  $notes = @($body.SelectNodes('./w:p', $ns) | ForEach-Object { ($_.SelectNodes('.//w:t', $ns) | ForEach-Object { $_.InnerText }) -join '' } | Where-Object { $_ -match '^(Điều kiện đổi trả:|Áp dụng cho sản phẩm|Cột Góp 12T|Tiền hàng chưa gồm)' })
  if ($notes.Count -ne 4) { throw "Cần 4 ghi chú điều kiện, thấy $($notes.Count)." }
  for ($noteIndex = 0; $noteIndex -lt $notes.Count; $noteIndex++) {
    $record = @{ sourceKey = "demo-docx:note:$($noteIndex + 1)"; sourceName = [IO.Path]::GetFileName($SourcePath); kind = 'note'; name = $notes[$noteIndex].Substring(0, [Math]::Min(80, $notes[$noteIndex].Length)); categorySlug = $null; payload = @{ 'Nội dung' = $notes[$noteIndex] } }
    $writer.WriteLine(($record | ConvertTo-Json -Compress -Depth 5))
  }
  Write-Output "note : $($notes.Count)"
} finally { $writer.Dispose() }
