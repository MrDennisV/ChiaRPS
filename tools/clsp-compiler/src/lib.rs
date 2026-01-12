use std::collections::HashMap;
use std::env;
use std::fs;
use std::path::Path;

use clvm_tools_rs::classic::clvm_tools::clvmc::CompileError;
use clvm_tools_rs::classic::clvm_tools::comp_input::RunAndCompileInputData;
use clvm_tools_rs::classic::platform::argparse::ArgumentValue;
use clvm_tools_rs::compiler::comptypes::CompileErr;
use clvm_tools_rs::compiler::srcloc::Srcloc;
use clvmr::Allocator;

pub fn compile_clsp(rel_path: &str) -> Result<(), CompileError> {
    compile_clsp_with_includes(rel_path, &[])
}

pub fn compile_clsp_with_includes(rel_path: &str, extra_includes: &[String]) -> Result<(), CompileError> {
    let cwd = env::current_dir().map_err(|e| {
        CompileError::Modern(
            Srcloc::start("*cwd*"),
            format!("could not get current directory: {e:?}"),
        )
    })?;

    let source_path = cwd.join(rel_path);
    if !source_path.exists() {
        return Err(CompileError::Modern(
            Srcloc::start(rel_path),
            "file not found".to_string(),
        ));
    }

    let mut allocator = Allocator::new();
    let mut arguments: HashMap<String, ArgumentValue> = HashMap::new();
    let mut include_paths = vec![
        ArgumentValue::ArgString(None, cwd.join("clsp").to_string_lossy().to_string()),
        ArgumentValue::ArgString(None, cwd.to_string_lossy().to_string()),
    ];
    for inc in extra_includes {
        include_paths.push(ArgumentValue::ArgString(None, inc.clone()));
    }

    arguments.insert("include".to_string(), ArgumentValue::ArgArray(include_paths));

    let file_content = fs::read_to_string(&source_path).map_err(|e| {
        CompileErr(
            Srcloc::start(rel_path),
            format!("could not read {rel_path}: {e:?}"),
        )
    })?;

    arguments.insert(
        "path_or_code".to_string(),
        ArgumentValue::ArgString(Some(source_path.to_string_lossy().to_string()), file_content),
    );

    let parsed = RunAndCompileInputData::new(&mut allocator, &arguments).map_err(|e| {
        CompileError::Modern(
            Srcloc::start(rel_path),
            format!("error preparing compilation: {e}"),
        )
    })?;

    let mut symbol_table = HashMap::new();
    parsed.compile_modern(&mut allocator, &mut symbol_table)?;
    Ok(())
}

pub fn hex_output_paths(clsp_path: &str) -> Vec<String> {
    let path = Path::new(clsp_path);
    let candidate = path.with_extension("hex");
    let mut results = Vec::new();
    if candidate.exists() {
        if let Some(s) = candidate.to_str() {
            results.push(s.to_string());
        }
    }

    let stem = match path.file_stem() {
        Some(s) => s.to_string_lossy().to_string(),
        None => return results,
    };

    let parent = match path.parent() {
        Some(p) => p,
        None => return results,
    };

    if let Ok(entries) = fs::read_dir(parent) {
        for entry in entries.flatten() {
            let entry_path = entry.path();
            if entry_path.extension().map(|e| e == "hex").unwrap_or(false) {
                if let Some(file_stem) = entry_path.file_stem() {
                    let file_stem = file_stem.to_string_lossy();
                    if file_stem.starts_with(&stem) {
                        if let Some(s) = entry_path.to_str() {
                            if !results.contains(&s.to_string()) {
                                results.push(s.to_string());
                            }
                        }
                    }
                }
            }
        }
    }

    results
}
