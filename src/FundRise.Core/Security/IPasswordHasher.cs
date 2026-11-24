namespace FundRise.Core.Security;

// Core only describes what it needs. How hashing works is an Infra detail (Lecture 8).
public interface IPasswordHasher
{
    string Hash(string password);
    bool Verify(string password, string hash);
}
