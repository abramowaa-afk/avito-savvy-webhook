Set WshShell = CreateObject("WScript.Shell")
WshShell.CurrentDirectory = "E:\avito_API"
WshShell.Run "cmd /k node webhook-server-complete.js", 1, False
