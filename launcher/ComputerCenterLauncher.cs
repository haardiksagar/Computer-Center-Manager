using System;
using System.Diagnostics;
using System.IO;
using System.Net.Sockets;
using System.Windows.Forms;

namespace ComputerCenterLauncher
{
    static class Program
    {
        [STAThread]
        static void Main()
        {
            string baseDir = AppDomain.CurrentDomain.BaseDirectory;
            int port = ReadPort(baseDir);
            string url = "http://localhost:" + port;

            if (IsPortOpen("127.0.0.1", port))
            {
                Process.Start(new ProcessStartInfo(url) { UseShellExecute = true });
                return;
            }

            string[] jarCandidates = new[]
            {
                Path.Combine(baseDir, "computer-center-2.0.0.jar"),
                Path.Combine(baseDir, "target", "computer-center-2.0.0.jar")
            };

            string jarPath = null;
            foreach (string c in jarCandidates)
            {
                if (File.Exists(c)) { jarPath = c; break; }
            }

            if (jarPath == null)
            {
                MessageBox.Show(
                    "Could not find computer-center-2.0.0.jar.\nPlace ComputerCenter.exe in the application folder.",
                    "Computer Center Manager",
                    MessageBoxButtons.OK,
                    MessageBoxIcon.Error
                );
                return;
            }

            string javaw = FindJava21();
            try
            {
                var psi = new ProcessStartInfo
                {
                    FileName = javaw,
                    Arguments = "-jar \"" + jarPath + "\"",
                    WorkingDirectory = baseDir,
                    UseShellExecute = false,
                    CreateNoWindow = true
                };
                Process.Start(psi);
            }
            catch (Exception ex)
            {
                MessageBox.Show(
                    "Failed to start Computer Center Manager.\nMake sure Java 21 is installed and MySQL is running.\n\nDetails: " + ex.Message,
                    "Computer Center Manager",
                    MessageBoxButtons.OK,
                    MessageBoxIcon.Error
                );
            }
        }

        static string FindJava21()
        {
            string javaRoot = @"C:\Program Files\Java";
            if (Directory.Exists(javaRoot))
            {
                foreach (string dir in Directory.GetDirectories(javaRoot, "jdk-21*"))
                {
                    string candidate = Path.Combine(dir, "bin", "javaw.exe");
                    if (File.Exists(candidate)) return candidate;
                }
            }
            return "javaw";
        }

        static int ReadPort(string baseDir)
        {
            string[] candidates = new[]
            {
                Path.Combine(baseDir, "application.properties"),
                Path.Combine(baseDir, "src", "main", "resources", "application.properties")
            };

            foreach (string path in candidates)
            {
                if (!File.Exists(path)) continue;
                foreach (string line in File.ReadAllLines(path))
                {
                    string trimmed = line.Trim();
                    if (trimmed.StartsWith("server.port="))
                    {
                        int p;
                        if (int.TryParse(trimmed.Substring("server.port=".Length).Trim(), out p))
                        {
                            return p;
                        }
                    }
                }
            }
            return 9090;
        }

        static bool IsPortOpen(string host, int port)
        {
            try
            {
                using (var client = new TcpClient())
                {
                    var result = client.BeginConnect(host, port, null, null);
                    bool success = result.AsyncWaitHandle.WaitOne(TimeSpan.FromMilliseconds(350));
                    if (!success) return false;
                    client.EndConnect(result);
                    return true;
                }
            }
            catch
            {
                return false;
            }
        }
    }
}
