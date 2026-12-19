# microBlock IDE (Offline Version)

Offline desktop version of the microBlock IDE.

**Current Version:** V3.2.0  
**Compatible OS:** Windows 10 or later, macOS (Apple Silicon), Linux

## Prerequisites

Before getting started, make sure the following tools are installed:

- Git
- Node.js v12.22.12
- npm
- Python 3.10

### 1. Install Node.js

We recommend using **Node.js v12.22.12** via `nvm` to develop this repository.

```bash
nvm install 12.22.12
nvm use 12.22.12
```

Verify the installation:

```bash
node --version
npm --version
```

### 2. Install Python 3.10

#### Windows

Install the Python Install Manager using Windows Package Manager (WinGet):

```cmd
winget install 9NQ7512CXL7T -e
```

Alternatively, download the Python Install Manager from:

https://www.python.org/downloads/

After installation, restart Command Prompt or PowerShell.

Install Python 3.10:

```cmd
py install 3.10
```

Verify the installation:

```cmd
py -3.10 --version
```

List all installed Python versions:

```cmd
py list
```

> If the `py install` command conflicts with the legacy Python Launcher,
> use `pymanager install 3.10` instead.

#### Linux / macOS

Install Python 3.10 using a package manager or installer appropriate for your operating system.

Verify the installation:

```bash
python3.10 --version
```

## Getting Started

### 1. Clone the project

```bash
git clone https://github.com/inexglobal/microBlock-IDE.git
cd microBlock-IDE
```

### 2. Create a Python 3.10 virtual environment

#### Windows

```cmd
py -3.10 -m venv venv
```

#### Linux / macOS

```bash
python3.10 -m venv venv
```

### 3. Activate the virtual environment

#### Linux / macOS

```bash
source venv/bin/activate
```

#### Windows (Command Prompt)

```cmd
venv\Scripts\activate.bat
```

#### Windows (PowerShell)

If PowerShell blocks script execution, configure the execution policy
for the current user:

```powershell
Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned -Force
```

This configuration only needs to be performed once and does not
require administrator privileges.

Activate the virtual environment:

```powershell
.\venv\Scripts\Activate.ps1
```

#### Verify the virtual environment

Verify the active Python version:

```bash
python --version
```

The output should display Python 3.10.x.

Make sure that `(venv)` appears at the beginning of your terminal prompt,
indicating that the virtual environment is active.

### 4. Install `electron-rebuild`

```bash
npm install --save-dev electron-rebuild
```

### 5. Install the dependencies

```bash
npm install
```

### 6. Run the program

```bash
npm start
```
