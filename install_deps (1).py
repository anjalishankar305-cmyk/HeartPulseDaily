import subprocess, sys
packages = ["pandas", "numpy", "scikit-learn"]
for pkg in packages:
    result = subprocess.run([sys.executable, "-m", "pip", "install", pkg], capture_output=True, text=True)
    output = (result.stdout + result.stderr).strip()
    last_line = output.splitlines()[-1] if output else "no output"
    print(f"{pkg}: {last_line}")
